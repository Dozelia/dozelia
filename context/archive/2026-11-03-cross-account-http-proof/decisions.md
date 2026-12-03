# Decisions and verification notes — cross-account-http-proof

## Phase 1

- 1.6 guard break: run with `SUPABASE_URL=https://example.supabase.co` in the environment, and separately in the worktree `.dev.vars`, with `BASE_URL=http://127.0.0.1:9`. Both `smoke` and `smoke:isolation` exit 2 with the guard message, and no connection error appears, so no request was sent.
- 1.7 cleanup break: with B dropped from `cleanupSteps`, `auth.users` has 1 row. After deleting the leftover and restoring the file, a rerun leaves 0 rows.
- 1.8 `finally` break: a wrong expectation on "B logs a dose" gives exactly 1 FAIL, both accounts are still deleted, and all 6 tables have 0 rows.
- 1.5 (CI) stays open until the branch is pushed (user decision 2026-12-03).

## Phase 2 — the deliberate break needs to bypass three layers, not two (2026-12-03)

**Finding.** Plan D5 and research §5 say an id-taking write has two layers: the code's `.eq("user_id")` filter and the per-operation policy. It actually has three. Postgres also applies the table's SELECT policy (`*_select_own`) to the rows an UPDATE or DELETE with a WHERE clause reads. A rolled-back SQL probe on local Postgres showed this. With only `doses_delete_own` set to `using (true)`, B's delete of A's dose removes 0 rows. With `doses_select_own` weakened too, it removes 1.

**Effect on 2.4 as written.** Removing the code filter in `doses/delete.ts` and running `alter policy doses_delete_own … using (true)` left the run fully green (43 PASS). The break proved nothing, so it was not accepted as verification.

**Adapted break (user decision: "Adapt: admin-client break").** In the break, the route uses `createAdminClient()` (service role, bypasses all RLS) and has no `.eq("user_id")`. This is the real bug the HTTP proof guards against: an endpoint that does not rely on RLS and forgets the owner filter. It is a worktree-only edit, then a rebuild and preview restart, and it is restored with `git checkout`.

| Row | Break                                                                                                             | Result                                                                                                                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2.4 | `doses/delete.ts`: admin client, no owner filter                                                                  | Exactly "A's target dose unchanged after B's delete" FAIL; 42 PASS                                                                                                                                                                                                  |
| 2.5 | Single-layer control: only `doses_delete_own` → `using (true)`, code intact                                       | All green (43 PASS)                                                                                                                                                                                                                                                 |
| 2.5 | Plan's two-layer break: code filter removed + `doses_delete_own` → `using (true)`                                 | All green (43 PASS): `doses_select_own` still blocks                                                                                                                                                                                                                |
| 2.6 | Same admin-client break in `doses/update.ts`, `weights/delete.ts`, `summary/shares/revoke.ts` at once (one build) | 5 FAIL, all in the 3 broken pairs: dose edit (B response `success=dose_updated` + A read-back), weight delete (A read-back only; the redirect target is the same either way, D4), revoke (B response `success=share_revoked` + A read-back). No other step went red |

Afterwards every policy was back to its migration definition: the only `using (true)` left in `public` is the pre-existing `meals_select_authenticated`. The code was restored, a clean rebuild passed 43/43 and the DB was left empty.

**Follow-up for Phase 3 and Phase 5.** Phase 3's mandatory break (`weight_entries_select_own using (true)`) targets the select layer itself, so the three-layer issue does not affect it. Phase 5's §6.9 must say that a write break has to bypass RLS (the admin client) or weaken the select policy as well; weakening the operation policy is not enough.

## Phase 3 — read-path breaks (2026-12-03)

| Row | Break                                                                                            | Result                                                                                                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.4 | Marker collision: `...seedA` removed from `steps` (A never exists); only the 7 leak steps judged | All 7 PASS: every positive marker comes from B's own data, no negative marker appears by accident. The A-dependent attack steps fail, as expected without A                                                                  |
| 3.5 | `alter policy weight_entries_select_own … using (true)`                                          | Exactly B's /timeline, /summary, /weight FAIL (leaked `123,4`, `121,9`; /weight also A's 2 weight ids); 47 PASS; export green (its own `user_id` filter). /dashboard green: `latestWeightQuery` still picks B's newer weight |
| 3.6 | 3.5 + `.eq("user_id", userId)` removed from `exportWeightsPage`                                  | The export step FAILs too (leaked `123,4`, `121,9`): 4 FAIL in total                                                                                                                                                         |

Restored afterwards: the policy is back to `(auth.uid() = user_id)`, the code is restored with `git checkout`, a clean rebuild passed 50/50 and all 6 tables are at 0.

**Note for later edits.** /dashboard reads `weight_entries` (`latestWeightQuery`, newest entry). It stays green under the 3.5 break only because B's weight (1 day ago) is newer than A's (2 and 3 days ago). If A's weights are ever dated after B's, the same break would also turn /dashboard red, and that red would be a real leak.

## Phase 4 — share lifecycle and expiry breaks (2026-12-03)

The green run had 60 steps, with 5/8 auth requests and 9/10 anonymous `/shared/` requests. `test:db` passed: 8 files, 218 tests, including `summary_share_expiry.test.sql` with 15 assertions. Both breaks were applied to the live local function with `pg_get_functiondef` + `replace` + `execute` (pattern-checked). Each was restored the same way, and afterwards the function's md5 matched the original exactly.

| Row | Break                                                                         | Result                                                                                                                                                                                                                                                                                                     |
| --- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.5 | `shared_summary` weights subquery: `where user_id = v_user_id` → `where true` | Exactly "A's witness link shows A's summary and none of B's data" FAILs (leaked B's `64,2` and B's weight `datetime`), and so does "B's link shows B's summary and none of A's data" (leaked A's `123,4`, `121,9`). The other 58 PASS                                                                      |
| 4.6 | `shared_summary`: `and s.expires_at > now()` → `>= now()`                     | `summary_share_expiry.test.sql` fails exactly tests 3, 6 and 9 ("1/7/14-day link exactly at its end returns null"). Both canaries stop early, because their precondition finds no `> now()` in the already-broken function. That is expected under this break. After the restore, `test:db` passed 218/218 |

`.sql` files are not formatted by Prettier (it has no SQL parser) or by lint-staged, so the "prettier --check" on the new suite does not apply.

## Impl-review fixes (2026-12-03, `reviews/impl-review.md`)

- **F1, local guard.** The guard now refuses a file that sets `SUPABASE_URL` twice. It strips an unquoted inline `# comment` and scans every `.dev.vars*` / `.env*` file in cwd except `*.example`. Its header, §6.4 and CLAUDE.md now say it sees only the script's directory. Checked with 9 fake-env cases. Env variant of the 1.6 break re-run: see below.
- **F2, D6 for share links.** A now has a third **lifecycle** link, and Phase 4's revoke and its 404 check use it, so they no longer touch the target link that B's revoke attack aims at. The 2.6 revoke break (admin client, no owner filter, in `summary/shares/revoke.ts`) was re-run on the full script (61 steps). Exactly "B tries to revoke A's target share link" and "A's target share link unchanged after B's revoke" FAIL; 59 PASS. Before this fix, A's own revoke step also went red, which the original 2.6 result could not show because it was recorded before Phase 4 existed.
- **F3, D4 resolved.** Since route-error-paths (bd917f3, already before the plan commit), `doses/delete` and `weights/delete` check the row count, so a foreign id answers `error=dose_invalid` / `error=weight_invalid`. The delete attacks now pin those codes, not just the page prefix. The plan's "open product question" about `success=…_deleted` no longer applies.
- **F6, mass-assignment read-back (Phase 2 adaptation, recorded late).** The plan said "A's /dashboard has exactly A's 2 dose ids" after B posts a dose with `user_id`. The step instead checks that A's list is non-empty, that every id is A's target or witness, and that B's extra date is absent. With "exactly 2", the 2.4 delete break would also turn this step red, breaking D6. B's dashboard is checked separately for exactly B's 2 doses.
- **F7, nausea clear.** The code comment now marks `success=nausea_cleared` for a 0-row delete as a deliberate idempotent exception to §6.6. The route takes no id, so B cannot address A's row.
- **F8, stop after a failed seed step.** `runStep` returns its verdict. When a `seedA`/`seedB` step fails, the main loop prints `STOP` and goes straight to cleanup. Proof: setting A's dose-id capture to expect 99 ids gives exactly that FAIL, then `STOP`, no attack steps, A deleted, B skipped (never signed up), and `auth.users` = 0. Effect on the recorded 1.8 break: a wrong seed expectation now stops the run there instead of continuing, and cleanup in `finally` is still what the break proves.
- **F9, robustness.** The script fixes the Warsaw date once per run (`WARSAW_TODAY`), so every date it posts or expects refers to the same day. The server still stamps nausea with its own "today", so a run that crosses Warsaw midnight can still fail, but only for the few seconds of a run. In CI the isolation step has `if: ${{ !cancelled() }}`, so a red smoke no longer hides the R1/R2 signal. This takes effect on the next CI run.
- **Final check after all fixes.** Lint, Prettier and `npm test` pass. Env variant of the guard break: both scripts exit 2 before any request. `smoke` passes. `smoke:isolation` passes 61/61 (auth 5/8, `/shared/` 9/10), and all 6 tables are at 0.

## NEEDS HUMAN CHECK

- Resolved 2026-12-03: 1.5, 2.3, 3.3, 4.4 — CI run 47208520373 on PR #30 (head 8ce296c) green; `smoke` job shows the three split steps and the empty-DB check passed.
