---
date: 2026-11-03T20:38:51Z
researcher: Claude (10x-research, unattended)
git_commit: 0783561a0e91861f68b0bd6ddc5a00e02cd3e39f
branch: test/cross-account-http-proof
repository: Dozelia/dozelia
topic: "How each owner-scoped route enforces ownership, what pgTAP already proves, and where a two-account HTTP proof lives cheapest (test-plan Phase 3, R1/R2)"
tags: [research, rls, smoke, summary-shares, pgtap, ci, idor]
status: complete
last_updated: 2026-11-03
last_updated_by: Claude (10x-research, unattended)
---

# Research: cross-account HTTP proof (R1, R2)

**Date**: 2026-11-03T20:38:51Z
**Researcher**: Claude (10x-research, unattended run; no live user)
**Git Commit**: 0783561a0e91861f68b0bd6ddc5a00e02cd3e39f
**Branch**: test/cross-account-http-proof
**Repository**: Dozelia/dozelia

## Research Question

For test-plan Phase 3 (`context/foundation/test-plan.md:85`, risks R1 `:34` and R2 `:35`):

1. Every route under `src/pages/api/` and every page that takes an id, token or owner-scoped lookup — how ownership is enforced (RLS, `.eq("user_id", …)`, RPC) and what the response is when the id belongs to another account.
2. What pgTAP already proves vs what is unproven (share expiry read path, HTTP behaviour).
3. Where the two-account scenario lives cheapest: new steps in `scripts/smoke.mjs` or a separate zero-dependency script, keeping smoke's constraints.

Method: every file in `src/pages/` (26 files), the query helpers they call in `src/lib/services/`, all 12 migrations, all 7 pgTAP suites, `scripts/smoke.mjs`, `.github/workflows/ci.yml`, `wrangler.jsonc` and `supabase/config.toml` were read in the primary context. No sub-agents were dispatched: the scope is about 40 small files and needed line-exact reading, not fan-out search. Supabase was not started; no test was run.

## Summary

- **No IDOR found on the inspected paths.** Every write route that accepts a row id filters by both `id` and `user_id = session user` and also sits behind a per-operation RLS policy (two layers). Every read on a signed-in page relies on RLS alone (one layer). Routes without an id take the owner from the session, never from the form. The public share page reads through one `security definer` RPC keyed by the token hash.
- **Response to a foreign id differs by route.** `doses/update`, `weights/update` and `shares/revoke` check the affected-row count and answer with an error code (`dose_invalid`, `weight_invalid`, `share_not_active`). `doses/delete` and `weights/delete` do not check it and answer **`success=dose_deleted` / `success=weight_deleted`** for a foreign or unknown id (silent no-op with a success message). Not a leak, but the HTTP test must assert A's row survives rather than trust the status.
- **Two layers mean a single-layer deliberate break stays green.** Removing only `.eq("user_id")` from a write route leaves RLS blocking B, and vice versa. A deliberate break must weaken both layers for one operation (or the one layer for the RLS-only reads) to see exactly one step go red.
- **Share expiry is already covered in pgTAP, contrary to the test-plan assumption.** `summary_share_link.test.sql` ages one link to `now() - 1 minute` (`:36-39`), asserts it returns null (`:76`) and has a canary that removes `and s.expires_at > now()` and sees the expired token work (`:122-134`). Not covered: the exact boundary (`expires_at = now()` is dead, `now() + 1s` is live), expiry per lifetime (1/7/14 days measured from `created_at`), an expired link that is also revoked, and the owner's list (`activeSharesQuery`) hiding an expired link. The HTTP path for an expired token is the same `null → 404` branch already exercised by the revoked-token smoke step.
- **Cheapest home: a separate zero-dependency script** (`scripts/smoke-isolation.mjs`) with a per-account cookie jar, run as a new step inside the existing CI `smoke` job between smoke and the empty-DB check. `smoke.mjs` keeps one global jar (`scripts/smoke.mjs:11`) used by every step, so two accounts there means refactoring all 53 steps.
- **No local-Supabase guard exists today.** `smoke.mjs` reads only `BASE_URL` (`:5`); nothing checks `SUPABASE_URL`, although test-plan §7 (`:169-170`) says smoke must. CI's smoke step does not export `SUPABASE_URL` to the script (`ci.yml:52-56`).
- **CI empty-DB check lists 4 tables** (`auth.users`, `profiles`, `doses`, `summary_shares` — `ci.yml:60`), not `weight_entries` or `nausea_days`. The catalog-driven pgTAP cascade test covers all user tables, but an isolation script that leaves a weight or nausea row would pass the CI check.

## Detailed Findings

### 1. Endpoint and page ownership table

Layer key: **E** = explicit owner filter in the query; **R** = RLS policy for that operation; **S** = owner taken from session, not from input; **T** = token-hash RPC.

| Route / page                        | Input id or key                        | Ownership enforcement                                                                                                                                                  | B sends A's id / key → response                                   | Source                                                                                                                                        |
| ----------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/doses`                   | none                                   | S (`user_id: user.id`) + R `doses_insert_own` with check                                                                                                               | extra `user_id` form field is ignored (not read) → row lands in B | `src/pages/api/doses.ts:9-11,30-34`; `20260928202417_create_doses_and_meals.sql:15-17`                                                        |
| `POST /api/doses/update`            | `dose_id`                              | E `.eq("id").eq("user_id", user.id)` + R `doses_update_own`                                                                                                            | 0 rows → `302 /dashboard?error=dose_invalid`                      | `src/pages/api/doses/update.ts:36-51`; `20261012130000_doses_update_own.sql:7-10`                                                             |
| `POST /api/doses/delete`            | `dose_id`                              | E + R `doses_delete_own`                                                                                                                                               | 0 rows, not checked → `302 /dashboard?success=dose_deleted`       | `src/pages/api/doses/delete.ts:31-39`; `…create_doses_and_meals.sql:19-21`                                                                    |
| `POST /api/weights`                 | none                                   | S + R `weight_entries_insert_own`                                                                                                                                      | like doses insert                                                 | `src/pages/api/weights.ts:30-34`; `20261012140000_create_weight_entries.sql:24-26`                                                            |
| `POST /api/weights/update`          | `weight_id`                            | E + R `weight_entries_update_own`                                                                                                                                      | 0 rows → `302 /weight?error=weight_invalid`                       | `src/pages/api/weights/update.ts:36-51`; `…create_weight_entries.sql:28-31`                                                                   |
| `POST /api/weights/delete`          | `weight_id`                            | E + R `weight_entries_delete_own`                                                                                                                                      | 0 rows, not checked → `302 /weight?success=weight_deleted`        | `src/pages/api/weights/delete.ts:31-43`; `…create_weight_entries.sql:33-35`                                                                   |
| `POST /api/nausea`                  | none (day is server "today")           | S on upsert; E `.eq("user_id")` on delete; R insert/delete                                                                                                             | B can only touch B's today row                                    | `src/pages/api/nausea.ts:28-34`; `20261012150000_create_nausea_days.sql:16-26`                                                                |
| `POST /api/profile`                 | none                                   | E `.eq("id", user.id)` + R `profiles_update_own`                                                                                                                       | extra `id`/`user_id` field is ignored (not in schema, not read)   | `src/pages/api/profile.ts:9-14,50-58`; `20260924225536_create_profiles_table.sql:27-30`                                                       |
| `POST /api/summary/shares/revoke`   | `share_id`                             | E `.eq("user_id")` + `.is("revoked_at", null)` + R `summary_shares_update_own` + column grant                                                                          | 0 rows → `302 /summary?error=share_not_active`                    | `src/pages/api/summary/shares/revoke.ts:29-45`; `20261031120000_summary_shares_revoke.sql:39-45`                                              |
| `GET /api/summary/export`           | none                                   | E `.eq("user_id", userId)` on 3 pagers + R select                                                                                                                      | B's CSV holds B's rows                                            | `src/pages/api/summary/export.ts:38-48`; `src/lib/services/summary-export.ts:85-108`                                                          |
| `POST /api/account/delete`          | none                                   | admin `deleteUser(user.id)` from session                                                                                                                               | cannot target another account                                     | `src/pages/api/account/delete.ts:22-35`                                                                                                       |
| `POST /summary/share` (create link) | none                                   | S + R `summary_shares_insert_own`; DB sets expiry                                                                                                                      | link always owned by B                                            | `src/pages/summary/share.astro:42-46`; `20261015120000_create_summary_shares.sql:25-51`                                                       |
| `GET /dashboard`                    | none                                   | **R only** (`latestDoseQuery`, `doseHistoryQuery`, `nauseaTodayQuery`, `latestWeightQuery`, `nauseaSinceQuery` have no user filter); profile by E `.eq("id", user.id)` | —                                                                 | `src/pages/dashboard.astro:65-93`; `src/lib/services/doses.ts:20-40`; `src/lib/services/nausea.ts:15-30`; `src/lib/services/weights.ts:37-55` |
| `GET /timeline`                     | none                                   | **R only**                                                                                                                                                             | —                                                                 | `src/pages/timeline.astro:33-37`                                                                                                              |
| `GET /summary`                      | none                                   | **R only** (incl. `activeSharesQuery`)                                                                                                                                 | —                                                                 | `src/pages/summary.astro:47-50`; `src/lib/services/summary-share.ts:130-141`                                                                  |
| `GET /weight`                       | none                                   | **R only**                                                                                                                                                             | —                                                                 | `src/pages/weight.astro:17`                                                                                                                   |
| `GET /taper`                        | `drug`, `dose` params (not owner keys) | R only (`latestDoseQuery`)                                                                                                                                             | —                                                                 | `src/pages/taper.astro:19-27`                                                                                                                 |
| `GET /profile`                      | none                                   | E `.eq("id", user.id)` + R                                                                                                                                             | —                                                                 | `src/pages/profile.astro:26-28`                                                                                                               |
| `GET /shared/[token]`               | token                                  | T `shared_summary(p_token)` security definer: `token_hash = sha256(token) and expires_at > now() and revoked_at is null`; anon client; rate limit 30/60 s per IP       | unknown/expired/ended → `404` + `no-store`                        | `src/pages/shared/[token].astro:26-75`; `20261031120000_summary_shares_revoke.sql:52-140`; `wrangler.jsonc:15-20`                             |
| `/api/auth/*`                       | email/password                         | GoTrue                                                                                                                                                                 | out of scope (no owner rows)                                      | `src/pages/api/auth/`                                                                                                                         |

Middleware redirects anonymous users from 6 path prefixes (`src/middleware.ts:5,25-29`); `/api/*` is not in that list, so each API route checks `context.locals.user` itself (all 10 owner-scoped API routes above do; seen at the `if (!user)` line of each file).

### 2. What pgTAP proves today (7 suites)

- `rls_isolation.test.sql` (78 assertions): as B, counts of A's rows are 0 for all 5 user tables; update/delete/re-assign of A's dose and weight affects 0 rows; A's share cannot be revoked by B; A's values read back unchanged as superuser (`:61-156`). Database layer only — it does not prove any route relies on it.
- `summary_share_link.test.sql` (33): exact JSON key sets, no B ids / emails / A user id in A's summary (`:51-73`); unknown, **expired**, hash-instead-of-token, null and empty tokens return null (`:75-80`); expiry trigger overrides client `created_at`/`expires_at` (`:105-113`); canary for the expiry clause (`:122-134`).
- `summary_share_revoke.test.sql` (31): revoke stamps `now()`, cannot be revived or back-dated, `expires_at` not updatable, ended link returns null while the sibling link works (`:44-113`), canaries (`:130-157`).
- `account_deletion_cascade.test.sql` (25): catalog-driven, every user table empties for the deleted account and keeps the other account's rows (`:109-186`).
- Unique/duplicate guards: `dose_duplicate_guard`, `weight_entries_unique`, `nausea_days_unique` — not relevant to R1/R2.

Unproven: everything at the HTTP layer with two accounts (R1 oracle, test-plan `:34`); expiry boundary and per-lifetime expiry; that an expired link drops out of the owner's "Aktywne linki" list (`activeSharesQuery` filters with a **client-supplied** `nowIso`, `summary-share.ts:130-141`, while the public path uses the database clock).

Historical claim check — test-plan R2 "Assumption to challenge" (`test-plan.md:35`): "The 14-day expiry runs on the database clock; its read path has no test of its own." **Partial**: the database-clock part is supported (`summary_shares_revoke.sql:72`); "no test of its own" is contradicted by `summary_share_link.test.sql:36-39,76,122-134`. Boundary and per-lifetime expiry remain untested.

### 3. smoke.mjs and CI constraints

- One global cookie jar (`scripts/smoke.mjs:11`) and one email (`:9`); `request()` reads the global jar unless `anonymous` (`:28-48`). Steps share module-level captured ids (`:62-86`). Adding account B means either a jar parameter on every call or a separate script.
- 53 steps; the script ends by deleting its account (`:437-446`), which the CI empty-DB step relies on (`ci.yml:57-64`).
- Zero dependencies, no TS imports (`test-plan.md:141-143`); constants copied from TS with a comment (`smoke.mjs:57-59`).
- Anonymous share-page requests in smoke: 6 (`:343-445`). The share rate limit is 30 per 60 s per IP (`wrangler.jsonc:19`); GoTrue allows 30 sign-ins + sign-ups per 5 min per IP (`supabase/config.toml:190`); smoke uses 2 sign-ups + 4 sign-in attempts. A second script in the same job must stay under both budgets together with smoke.
- Email confirmation is off locally (`supabase/config.toml:209`), so sign-up then sign-in works without email.
- CI `smoke` job order: start Supabase → `test:db` → write `.env`/`.dev.vars` from `supabase status` → build → preview + smoke → empty-DB check (4 tables) → stop (`ci.yml:41-66`). `supabase/setup-cli` is pinned to `latest` (`ci.yml:37-39`) and `psql` is assumed preinstalled (`ci.yml:61`) — both contradict the lesson "Make CI steps install or pin every tool they call" (`lessons.md`); pre-existing, outside this change unless touched.

### 4. Local-only guard

- No guard exists in `scripts/` (`smoke.mjs` reads `BASE_URL` only, `:5`). The server under test reads `SUPABASE_URL` from `.dev.vars` under the Cloudflare preview (CLAUDE.md "Environment"); the main checkout's `.dev.vars` points at hosted Supabase (user memory), which is exactly what a guard must refuse.
- CI writes `.env` and `.dev.vars` from `API_URL` of local Supabase (`ci.yml:46-50`), which is `http://127.0.0.1:54321` by Supabase CLI default.
- A later Playwright phase also needs the same guard (`test-plan.md:87`), so a standalone `.mjs` guard module is reusable.

### 5. Deliberate-break feasibility

- Write routes with E + R (doses update/delete, weights update/delete, revoke): weakening only E or only R leaves the other layer refusing B, so the matching step stays green. A red step needs both weakened for one operation, e.g. delete `.eq("user_id", user.id)` in `src/pages/api/doses/delete.ts:31` **and** run `alter policy doses_delete_own on public.doses using (true)` against local Postgres, then `supabase db reset` (or the inverse `alter policy`) to restore.
- RLS-only reads (dashboard, timeline, summary, weight): `alter policy doses_select_own on public.doses using (true)` alone makes A's dose appear in B's timeline — one step goes red.
- Export: E + R; same two-layer rule as writes (`summary-export.ts:87,98,108`).
- Insert routes (S + R with check): replacing `user_id: user.id` with a form value is the break; RLS `with check` then refuses B inserting as A, so the break also needs `alter policy doses_insert_own … with check (true)`.

## Code References

- `src/pages/api/doses/delete.ts:31-39` — foreign id → success redirect (no row-count check)
- `src/pages/api/weights/delete.ts:31-43` — same for weights
- `src/pages/api/doses/update.ts:49-51`, `src/pages/api/weights/update.ts:49-51`, `src/pages/api/summary/shares/revoke.ts:43-45` — 0 rows → error code
- `src/lib/services/doses.ts:20-40`, `src/lib/services/weights.ts:37-55`, `src/lib/services/nausea.ts:15-30,63-70` — RLS-only reads
- `src/lib/services/summary-share.ts:130-141` — owner list filtered by client clock
- `supabase/migrations/20261031120000_summary_shares_revoke.sql:52-140` — live `shared_summary`; returns dose and weight row `id`s to anon (`:92,103`)
- `supabase/tests/database/summary_share_link.test.sql:36-39,76,122-134` — existing expiry proof and canary
- `scripts/smoke.mjs:11,28-48,437-446` — single jar, request helper, self-deletion
- `.github/workflows/ci.yml:52-64` — smoke step and 4-table empty check

## Architecture Insights

- Defense in depth on writes (explicit filter + RLS) is deliberate and consistent across the 5 id-taking write routes; reads deliberately lean on RLS only. An HTTP proof therefore protects mostly against a future route that forgets **both** — the realistic regression is a new table without a policy or a new route using an admin/service client.
- `shared_summary` returns row `id`s for doses and weights (`summary_shares_revoke.sql:92,103`); the shared page uses them only as map keys for nausea counts (`src/components/SummarySections.astro:53-54`) and does not render them as text. Those ids are usable only by the owner (RLS), so this is not a leak, but "no identifiers" in the R2 oracle should be read as "no user id, email or share id" (what the migration comment promises, `:51`).

## Historical Context (from prior changes)

- `context/archive/2026-10-06-rls-isolation-proof/plan.md:42` — explicitly left "HTTP-level coverage" to smoke; this change fills that gap.
- `context/archive/2026-10-06-rls-isolation-proof/plan.md:127` — `test:db` placed right after Supabase start in the `smoke` job; new pgTAP files are picked up by the same step.
- `context/archive/2026-10-31-summary-share-revoke/`, `2026-10-15-summary-share-link/` — introduced the revoke route and `shared_summary`; their pgTAP suites are cited above.
- `context/archive/2026-10-06-account-deletion-cascade-proof/` — introduced the CI empty-DB check.

## Related Research

Not applicable beyond the archived changes above.

## Open Questions

- Should `doses/delete` and `weights/delete` answer a foreign id with an error instead of `success=…`? It is a UX/honesty question (R6-adjacent), not a leak; this change only pins the observable outcome. Product decision for the user.
- Should `shared_summary` stop returning row ids? Low value; record only.
