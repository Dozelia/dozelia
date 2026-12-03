<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Cross-account HTTP proof (R1, R2)

- **Plan**: context/changes/cross-account-http-proof/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-12-03
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 6 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Success criteria were re-run on 2026-12-03 and all passed:

- lint, `npm test`, `astro check`
- `test:db`: 8 files, 218 tests
- `smoke` and `smoke:isolation`: 60 steps, auth 5/8, `/shared/` 9/10
- 6-table empty-DB check: 0 rows
- Prettier on test-plan.md and CLAUDE.md; §6.9 present
- CI run 47208520373 (PR #30) green with the three split steps

Every manual row has a recorded break in `decisions.md`.

## Findings

### F1 — Local guard can pass while the server uses a hosted database

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: scripts/assert-local-supabase.mjs:10-17, 41-46
- **Detail**: There are three gaps.
  - `readEnvFileValue` returns the first `SUPABASE_URL=` line. wrangler/dotenv uses the last one (`override: true`), so a local line followed by a hosted line passes the guard while the server uses the hosted value.
  - The guard reads only `process.env`, `.dev.vars` and `.env`. When `.dev.vars` is absent, wrangler and Vite also load `.env.local` and `.env.<mode>[.local]`, and `.env.local` is not gitignored.
  - It reads the script's cwd, not the server's. A preview started from the main checkout, whose `.dev.vars` is not local, passes as long as the worktree's files are local.

  CLAUDE.md and §6.4 say "every SUPABASE_URL", which overstates the coverage. Related: an inline `# comment` after a local URL makes the guard refuse, which fails safe.

- **Fix A ⭐ Recommended**: Harden the parser and document the remaining limit.
  - Change: take the last match, refuse duplicate keys, strip an unquoted inline `#` comment, and also scan `.env.local`, `.env.*` and `.dev.vars.*` in cwd. In the guard header, §6.4 and CLAUDE.md, state that the guard checks the script's environment, so the server must be started from the same directory.
  - Strength: Closes the two silent-bypass paths that can be checked locally, and makes the remaining limit visible.
  - Tradeoff: Touches a guard that is already proven (re-run the 1.6 break). The server-cwd limit stays.
  - Confidence: HIGH — dotenv last-wins and `getDefaultEnvFiles` were confirmed in `node_modules/wrangler`.
  - Blind spot: Astro/Vite `--mode` variants that are not in cwd.
- **Fix B**: Document only.
  - Change: state the limits in the header comment, §6.4 and CLAUDE.md.
  - Strength: No code change, so the proof stays as it is.
  - Tradeoff: The silent last-wins and `.env.local` bypasses remain.
  - Confidence: MEDIUM — it relies on people reading the comment.
  - Blind spot: How likely an appended hosted URL is in practice.
- **Decision**: FIXED (Fix A): last-value semantics replaced by refusing duplicate keys; inline `#` stripped; scans `.dev.vars*` and `.env*` (not `*.example`); server-cwd limit documented in the guard header, §6.4 and CLAUDE.md. 9 fake-env cases checked.

### F2 — Phase 4 reuses A's target share link, breaking D6

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: scripts/smoke-isolation.mjs:679-686 (vs the attack at :435)
- **Detail**: D6 says attacks hit only target rows and later steps use witness rows, so one break reddens only its own step. Phase 4's "A revokes A's target share link" revokes the same link that Phase 2's revoke attack aims at. Under the 2.6 revoke break (admin client, no owner filter), B really revokes it. A's revoke then matches 0 rows (`.is("revoked_at", null)`) and answers `share_not_active`, so a fourth, unrelated step turns red. The 2.6 result in `decisions.md` ("no other step went red") was recorded at 270d083, before Phase 4 existed. The root cause is the plan: the Phase 4 contract says "A revokes A's target link".
- **Fix A ⭐ Recommended**: Give A a third, "lifecycle" link that the Phase 4 revoke and its 404 check use. Re-run the 2.6 revoke break and update `decisions.md`.
  - Strength: Restores D6 across the whole script. Creating a link is an authenticated request, so the anonymous budget (9/10) stays the same.
  - Tradeoff: One more seed step, a new `shareIds` index (newest-first capture order changes), and one break re-run.
  - Confidence: HIGH — the cascade path is visible in `revoke.ts:33`.
  - Blind spot: The summary baseline (`idCount === 2`) needs to change to 3.
- **Fix B**: Keep the code. Re-run the 2.6 revoke break on the full script and record the cascade in `decisions.md`.
  - Strength: No code change.
  - Tradeoff: The "exactly its own steps" property is lost for revoke.
  - Confidence: HIGH.
  - Blind spot: None significant.
- **Decision**: FIXED (Fix A): A gets a third "lifecycle" link; Phase 4 revokes it. Re-ran the 2.6 revoke break on the full script (61 steps): exactly the 2 revoke-attack steps FAIL, 59 PASS. Recorded in decisions.md.

### F3 — Foreign-id delete pins are weaker than the routes now allow, and the comments are stale

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: scripts/smoke-isolation.mjs:388-392, 422-426
- **Detail**: Since route-error-paths (bd917f3, before the plan commit), `doses/delete` and `weights/delete` check the row count and answer `error=dose_invalid` / `error=weight_invalid` for a foreign id. The steps pin only `/dashboard` / `/weight` (D4), so a regression back to `success=…_deleted` stays green at the HTTP layer, although hermetic route tests cover it. The comments at :391 and :425 still say `success=…_deleted` and contradict §6.9. The plan's D4 and its "open product question" are outdated.
- **Fix**: Pin `location: "/dashboard?error=dose_invalid"` and `"/weight?error=weight_invalid"`, update the two comments, and note in `decisions.md` that D4 is resolved.
- **Decision**: FIXED: delete attacks pin `?error=dose_invalid` / `?error=weight_invalid`; comments and §6.9 updated; D4 resolved in decisions.md. Green run confirmed.

### F4 — CI empty-DB and readiness steps still rely on preinstalled psql and curl

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml:53-55, 64-70
- **Detail**: The lesson "Make CI steps install or pin every tool they call" names `psql` assumed preinstalled. This change extended that step to 6 tables and rewrote the `curl` loop. The plan explicitly deferred this ("What We're NOT Doing"), so it is pre-existing and out of scope, not drift.
- **Fix**: Keep it as a follow-up. In a later change, switch the empty-DB loop to `docker exec supabase_db_<project> psql …` (the image is pinned through the locked CLI).
- **Decision**: FOLLOW-UP: queued in follow-ups/review-fixes.md (out of this change's scope per the plan).

### F5 — Stale numbers and status in docs

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/foundation/test-plan.md:85, :222
- **Detail**: §4 Phase 3 still says "CI green pending the first push", but CI run 47208520373 is green. §6.9 says smoke uses 6 share-page requests; `smoke.mjs` makes 5.
- **Fix**: Change the §4 status to "done; CI green (PR #30)" and the §6.9 count to 5.
- **Decision**: FIXED: §4 Phase 3 "CI green (PR #30)"; §6.9 smoke share requests 5; step count 61 in §3 and §4 (after F2).

### F6 — Mass-assignment read-back relaxed, but not recorded

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: scripts/smoke-isolation.mjs:493-507
- **Detail**: The plan said "A's /dashboard has exactly A's 2 dose ids". The code checks "non-empty, and every id is A's target or witness", so a delete break does not cascade (keeps D6). This is deliberate and commented in code, but missing from `decisions.md`.
- **Fix**: Add one line to `decisions.md`, Phase 2.
- **Decision**: FIXED: recorded in decisions.md (Impl-review fixes, F6).

### F7 — Nausea clear pins success for a 0-row delete

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke-isolation.mjs:525-530
- **Detail**: The step pins `success=nausea_cleared` when B has no nausea row. Read literally, this contradicts the §6.6 rule "an update or delete that changes 0 rows is an error". It is defensible: clearing a toggle is idempotent, and the route filters by session user and day, so B cannot address A's row.
- **Fix**: Add a one-line comment marking it as a deliberate idempotent exception.
- **Decision**: FIXED: comment marks the idempotent exception to §6.6.

### F8 — Misleading PASS lines after a failed seed step

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke-isolation.mjs:375, 407 (attack steps), main loop
- **Detail**: If id capture fails and leaves `""`, the edit attacks still PASS, because zod rejects `""` with the same `dose_invalid` / `weight_invalid` code. There is no false green: the seed `idCount` checks already fail the run. But the output then shows attack PASS lines that proved nothing.
- **Fix**: Stop the main steps (then run cleanup) when a seed step fails.
- **Decision**: FIXED: a failed seed step stops the main steps and goes to cleanup; proven with a broken id-capture expectation (STOP, no attacks, accounts cleaned up).

### F9 — Minor robustness: Warsaw midnight and CI step chaining

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/smoke-isolation.mjs:30-62, 313, 560; .github/workflows/ci.yml (smoke steps)
- **Detail**: Row dates are fixed at module load, but "today" is recomputed later, so a run that crosses Warsaw midnight can flake the nausea checks. The window is a few seconds a day. In CI, a red `smoke` skips `smoke:isolation`, so one failure hides the other signal.
- **Fix**: Compute `today` once at start. Optionally add `if: ${{ !cancelled() }}` to the isolation step.
- **Decision**: FIXED: `WARSAW_TODAY` fixed once per run (server-side midnight window remains, documented); `if: ${{ !cancelled() }}` on the CI isolation step.
