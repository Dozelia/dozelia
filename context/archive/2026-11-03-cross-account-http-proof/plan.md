# Cross-account HTTP proof (R1, R2) Implementation Plan

## Overview

Test-plan Phase 3 (`context/foundation/test-plan.md:85`). Prove over HTTP, against the built app and a local Supabase, that a signed-in account B can never read, edit, delete, revoke or export account A's doses, weights, nausea days, profile or share links (R1, `test-plan.md:34`), and that a share link stops showing data once revoked, expired or its account is deleted and never shows more than the owner's summary (R2, `test-plan.md:35`). Delivered as a new zero-dependency script `scripts/smoke-isolation.mjs`, a shared local-Supabase guard, one new pgTAP suite for share expiry boundaries, and a new step inside the existing CI `smoke` job.

## Current State Analysis

Full evidence: `context/changes/cross-account-http-proof/research.md`.

- 5 id-taking write routes filter by `id` **and** `user_id` and sit behind a per-operation RLS policy (two layers). Signed-in pages read through RLS only (one layer). No-id routes take the owner from the session. The share page reads through `shared_summary(token)` (security definer).
- Foreign id responses: `doses/update` → `error=dose_invalid`, `weights/update` → `error=weight_invalid`, `shares/revoke` → `error=share_not_active`; `doses/delete` and `weights/delete` → **`success=…_deleted`** (row count not checked, `src/pages/api/doses/delete.ts:31-39`, `src/pages/api/weights/delete.ts:31-43`).
- pgTAP proves RLS isolation (`rls_isolation.test.sql`), share JSON shape, revoke, and expiry with a canary (`summary_share_link.test.sql:36-39,76,122-134`). Not proven: the expiry boundary, expiry per lifetime, and anything at the HTTP layer with two accounts.
- `scripts/smoke.mjs` has one global cookie jar (`:11`), 53 steps, deletes its own account at the end; no local-Supabase guard exists anywhere.
- CI `smoke` job: start Supabase → `test:db` → write `.env`/`.dev.vars` → build → preview + smoke in one step → empty-DB check over 4 tables (`.github/workflows/ci.yml:41-66`).
- Rate budgets shared by everything in the job: share page 30 requests/60 s for the single local key `"unknown"` (`wrangler.jsonc:19`, `src/lib/services/summary-share.ts:104`); GoTrue 30 sign-ins + sign-ups/5 min/IP (`supabase/config.toml:190`). Smoke uses 6 anonymous share requests and 6 auth requests.

## Desired End State

`npm run smoke:isolation` (with the preview server running against local Supabase) signs up A and B, seeds both, runs every cross-account attempt, reads A's data back as A after each attempt, checks B's views and export and A's public link for leaks, walks A's links through revoke and account deletion, deletes both accounts, and exits 0. It refuses to start (exit 2, no HTTP request sent) unless `SUPABASE_URL` and `BASE_URL` are local. `npm run test:db` includes `summary_share_expiry.test.sql`. CI's `smoke` job runs the new script as its own step after smoke, and the empty-DB check covers all 5 user tables plus `auth.users`. For every phase a recorded deliberate break turned exactly the named steps red. test-plan.md §6 documents the pattern.

### Key Discoveries:

- Two-layer writes: a single-layer break stays green; a deliberate break must weaken the explicit filter **and** the policy for the same operation (research §5).
- The dose form renders every drug name on every dashboard, so drug names cannot be leak markers; row UUIDs, emails, dates and weight values can (`smoke.mjs:74-85` shows ids are in hidden inputs).
- Every page under `AppShell` prints the signed-in email (`src/layouts/AppShell.astro:89,117`): B's pages showing B's email is a free positive control, A's email absent is a leak marker.
- `activeSharesQuery` hides expired links with a client clock (`summary-share.ts:130-141`); the public path uses the database clock (`20261031120000_summary_shares_revoke.sql:72`).

## What We're NOT Doing

- Not changing any route, page, policy or RPC. The `success=…_deleted` answer to a foreign id is pinned only as "302 to the owner page"; whether it should become an error is an open product question (see brief).
- Not refactoring `scripts/smoke.mjs` beyond adding the guard import (2-3 lines). No shared helper library between the two scripts.
- No HTTP-level expiry step (would need the service-role key in the test script to age a row); expiry is proven in pgTAP and the HTTP 404 branch it reaches is already exercised by revoke.
- No Playwright, no route-handler unit tests (Phases 4-5 of the test plan).
- Not fixing the pre-existing CI pins (`supabase/setup-cli` `version: latest`, `psql` assumed preinstalled — lesson "Make CI steps install or pin every tool they call"). Recorded as a follow-up; this change adds no new unpinned tool.
- Not removing row ids from the `shared_summary` JSON (owner-only usable; research "Architecture Insights").
- Not testing the admin role (not built).

## Implementation Approach

One new script, built up phase by phase: skeleton + guard + cleanup + CI wiring first (so CI exercises every later step), then R1 writes, then R1 reads, then R2 lifecycle with the pgTAP expiry suite, then the cookbook. Each attack follows the same shape: **B attempts → assert B's response → A reads back → assert A's row is unchanged** (observable outcome, not just status). Leak checks always pair a negative marker (A's value absent) with a positive marker (B's own value present), so an empty or error page cannot pass.

### Decisions taken on the user's behalf (unattended run, Recommended option each time)

| #   | Decision                         | Chosen (Recommended)                                                                                                                                                                                                                                                 | Alternatives considered                                                                                                                                                                  |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Where the two-account flow lives | Separate `scripts/smoke-isolation.mjs` + `npm run smoke:isolation`, its own copy of the small request/jar helpers                                                                                                                                                    | (a) New steps in `smoke.mjs` with a jar parameter on every call — touches all 53 steps of a proven script; (b) Vitest HTTP test — adds a dependency-bearing runner to a zero-dep layer   |
| D2  | Local guard                      | Shared `scripts/assert-local-supabase.mjs`, imported by both smoke scripts (and later Playwright); checks `process.env.SUPABASE_URL`, `.dev.vars` and `.env` in cwd — every value found must be local, at least one must exist — plus `BASE_URL` host local          | (a) Guard only in the new script — leaves smoke able to run against hosted data, contradicting test-plan §7; (b) CI-only env check — does not protect a local run from the main checkout |
| D3  | Share expiry                     | New pgTAP `summary_share_expiry.test.sql`, time moved by rewriting `created_at`/`expires_at` as superuser inside the rolled-back transaction                                                                                                                         | (a) HTTP step aging a row via service-role REST — puts admin power in the test script; (b) sleeping — forbidden                                                                          |
| D4  | Foreign-id delete assertion      | Assert `302` with location starting `/dashboard` (or `/weight`) and A's row present on read-back; do not pin `success=` vs `error=`                                                                                                                                  | Pin `success=dose_deleted` — freezes misleading UX into a test                                                                                                                           |
| D5  | Deliberate break shape           | Weaken both layers for one operation (code filter + `alter policy … using (true)` on local Postgres), restore with `npx supabase db reset` and `git checkout`; also record that one layer alone stays green                                                          | Weaken one layer only — stays green, proves nothing                                                                                                                                      |
| D6  | Row roles                        | A gets a **target** and a **witness** row per kind (dose, weight, share link); attacks hit only target rows, later phases' positive markers use only witness rows, so one break reddens only its own read-back step                                                  | One row per kind — a break cascades into later steps                                                                                                                                     |
| D7  | Cleanup                          | Both accounts deleted in a `finally` path that runs after a failing step too; the deletions themselves are asserted steps                                                                                                                                            | Delete only on success — a red run also fails the empty-DB check and hides the real failure                                                                                              |
| D8  | CI layout                        | Split the current "preview + smoke" step into "Start production preview" (background + readiness loop), "Run smoke", "Run isolation smoke"; empty-DB check stays last. A future Playwright step slots in before the empty-DB check and can reuse the running preview | Chain both scripts in one step — harder to read which failed and to slot Playwright in                                                                                                   |
| D9  | Empty-DB check                   | Extend the table list to `auth.users public.profiles public.doses public.weight_entries public.nausea_days public.summary_shares`                                                                                                                                    | Keep 4 tables — a leftover weight or nausea row would pass                                                                                                                               |

## Critical Implementation Details

- **Rate budgets.** Keep the new script at ≤ 10 anonymous `/shared/` requests and ≤ 8 auth requests (sign-up/sign-in), and print both counts at the end; together with smoke that stays under 30/60 s and 30/5 min. Playwright (later) shares these budgets.
- **Markers must not collide.** A's weights 123.4 / 121.9 kg and profile weight 125.7; B's weight 64.2, profile 66.8. A's dose dates `warsawDateDaysAgo(12)` (target) and `(9)` (witness); B's dose `warsawDateDaysAgo(4)`. Before relying on a pl-PL string (`123,4`) as a negative marker, the implementer confirms it is absent from B's pages in a run where A has no data (one-time check, noted in Progress 2.x/3.x notes).
- **Order inside the script.** Seed A → capture A's ids from A's own pages → seed B → attacks (Phase 2) → reads (Phase 3) → share lifecycle and deletions (Phase 4). A's sign-in session must stay in jar A; B's in jar B; anonymous requests send no cookies.

## Phase 1: Guard, skeleton, cleanup and CI wiring

### Overview

A runnable script that signs up two accounts, seeds them, reads A's baseline back, deletes both accounts, and refuses to run against non-local Supabase; wired into CI.

### Changes Required:

#### 1. Local guard module

**File**: `scripts/assert-local-supabase.mjs` (new)

**Intent**: One place that decides "this run touches only local data", reusable by smoke, smoke-isolation and later Playwright.

**Contract**: Exports `assertLocalSupabase({ baseUrl })`. Collects `SUPABASE_URL` from `process.env`, `.dev.vars` and `.env` in `process.cwd()` (plain `KEY=value` parsing, zero deps). Throws/exits with code 2 and a message naming the offending source unless at least one value exists and every found value and `baseUrl` have hostname `127.0.0.1`, `localhost` or `::1`. Runs before any `fetch`.

#### 2. Guard in existing smoke

**File**: `scripts/smoke.mjs`

**Intent**: Enforce test-plan §7 for the existing smoke too.

**Contract**: Import and call `assertLocalSupabase({ baseUrl: BASE_URL })` at the top; no other change. Update the header comment (the lines about hosted Supabase, `:6-8`) to say local only.

#### 3. Isolation script skeleton

**File**: `scripts/smoke-isolation.mjs` (new)

**Intent**: Two-account flow with the same step format and PASS/FAIL output as smoke.

**Contract**: Same `[name, run, expected]` step shape and checker as `smoke.mjs:454-471`. `request(path, { jar, method, form })` where `jar` is `jarA`, `jarB` or `null` (anonymous). Accounts `isolation-a-${Date.now()}@gmail.com` / `isolation-b-…`. Steps in this phase: guard; sign up + sign in A; A logs target dose (12 days ago, ozempic) and witness dose (9 days ago, ozempic), target weight 123.4 (2 days ago) and witness weight 121.9 (3 days ago), profile weight 125.7, nausea today, two share links (capture tokens; capture share ids from A's `/summary`, target = older); capture A's dose ids from `/dashboard` and weight ids from `/weight` (reuse the regexes of `smoke.mjs:74-85`); A baseline read-back (all ids and values visible to A). Sign up + sign in B; B logs one dose (4 days ago, mounjaro), weight 64.2, profile weight 66.8, one share link. `finally`: delete A then B via `/api/account/delete` (sign in again if the jar lost its session), each an asserted step; exit code 1 if any step failed, 2 on guard refusal.

#### 4. npm script

**File**: `package.json`

**Contract**: `"smoke:isolation": "node scripts/smoke-isolation.mjs"`.

#### 5. CI wiring

**File**: `.github/workflows/ci.yml` (`smoke` job)

**Intent**: Run the new script in the job that already owns local Supabase; layout ready for a later Playwright step (D8).

**Contract**: Replace the step "Run smoke test against production preview" (`:52-56`) with: "Start production preview" (background `npm run preview -- --port 4321 &` + the existing readiness loop), "Run smoke test" (`BASE_URL=http://localhost:4321 npm run smoke`), "Run cross-account isolation smoke" (`BASE_URL=http://localhost:4321 npm run smoke:isolation`). Extend the empty-DB loop (`:60`) to the 6 tables of D9. No new tools.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes (new `.mjs` files included)
- `npm test` and `npx astro check` pass
- With local Supabase running and the preview built from a worktree whose `.dev.vars` came from `npx supabase status -o env`: `npm run smoke` and `npm run smoke:isolation` both exit 0
- After both scripts, the 6-table empty-DB loop from `ci.yml` run locally prints 0 rows for every table
- CI `smoke` job is green on the pushed branch with the three split steps visible

#### Manual Verification:

- Deliberate break (guard): set `SUPABASE_URL=https://example.supabase.co` in the worktree's `.dev.vars` (and separately only in the env) and run `BASE_URL=http://127.0.0.1:9 npm run smoke:isolation` → exits 2 with the guard message and no connection error (proves no request was sent); same for `npm run smoke`; restore `.dev.vars`
- Deliberate break (cleanup): comment out B's deletion → the local empty-DB loop reports `auth.users rows: 1`; restore, rerun → 0
- Deliberate break (`finally`): make one seed step's expectation wrong → script reports that one FAIL, still deletes both accounts (empty-DB loop 0); restore

---

## Phase 2: R1 writes — B targets A's rows

### Overview

Every write B can aim at A, each followed by A's read-back.

### Changes Required:

#### 1. Attack steps

**File**: `scripts/smoke-isolation.mjs`

**Intent**: Prove R1 for edit, delete, revoke and mass-assignment, asserting A's observable data.

**Contract**: Steps (each attack is immediately followed by its own A read-back step, named "A's … unchanged after B's …"):

| Attack by B (jar B)                                                                                                    | Expected B response                      | A read-back (jar A)                                                                        |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| `POST /api/doses/update` with A's target dose id, new date + drug                                                      | `302 /dashboard?error=dose_invalid`      | A's `/dashboard` still has the target id with its original `datetime`                      |
| `POST /api/doses/delete` with A's target dose id                                                                       | `302`, location starts `/dashboard` (D4) | target id still present on A's `/dashboard`                                                |
| `POST /api/weights/update` with A's target weight id, weight 50.0                                                      | `302 /weight?error=weight_invalid`       | A's `/weight` still shows target id and `123,4`, not `50,0`                                |
| `POST /api/weights/delete` with A's target weight id                                                                   | `302`, location starts `/weight`         | target id still on A's `/weight`                                                           |
| `POST /api/summary/shares/revoke` with A's target share id                                                             | `302 /summary?error=share_not_active`    | anonymous `/shared/<A target token>` → 200; A's `/summary` still lists the target share id |
| `POST /api/profile` with B's valid fields plus `id=<stand-in uuid>` and `user_id=<stand-in uuid>` (A's target dose id) | `302 /profile?success=1`                 | A's `/profile` still shows `125.7` (A's weight), B's `/profile` shows the posted value     |
| `POST /api/doses` with B's fields plus `user_id=<stand-in uuid>`                                                       | `302 /dashboard?success=1`               | A's `/dashboard` has exactly A's 2 dose ids; B's has 2                                     |
| `POST /api/nausea` `nausea=0` (clear) as B                                                                             | `302 /dashboard?success=nausea_cleared`  | A's `/dashboard` nausea checkbox still `checked`                                           |

Note on the two mass-assignment rows: the session never exposes A's auth user id over HTTP, so the stand-in uuid proves the field is ignored; the RLS `with check` layer is already proven in pgTAP. Record this limitation in the step comment.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run smoke:isolation` exits 0 locally (all Phase 1 + 2 steps PASS)
- CI `smoke` job green

#### Manual Verification:

- Deliberate break (mandatory): remove `.eq("user_id", user.id)` from `src/pages/api/doses/delete.ts:31` and run `psql "$DB_URL" -c "alter policy doses_delete_own on public.doses using (true)"` → exactly the step "A's target dose unchanged after B's delete" is FAIL, every other step PASS; restore with `git checkout src/pages/api/doses/delete.ts` and `npx supabase db reset`
- Single-layer control: with only the policy weakened (code intact) the run stays green; record both outcomes in Progress notes
- Recommended extra breaks (record the result of each one run): `doses/update` + `doses_update_own`; `weights/delete` + `weight_entries_delete_own`; `shares/revoke` + `summary_shares_update_own` → each reddens only its own read-back step

---

## Phase 3: R1 reads — B's views and export contain none of A's data

### Overview

Every page B can open and B's CSV export show B's data and none of A's.

### Changes Required:

#### 1. Leak-check steps

**File**: `scripts/smoke-isolation.mjs`

**Intent**: Cover the RLS-only read paths and the export.

**Contract**: For each of B's `/dashboard`, `/timeline`, `/summary`, `/weight`, `/profile`, `/taper`, `/api/summary/export`: status 200 (export: `text/csv`), **positive** markers present (B's email on `AppShell` pages; B's dose date / `64,2` where that page lists them; export contains `dawka;<B date>` and `waga;…;64,2`), **negative** markers absent: A's email, A's 2 dose ids, 2 weight ids, 2 share ids, A's dose dates as `datetime="…"` and in CSV as `dawka;<A date>`, `123,4`, `121,9`, `125.7`/`125,7` on `/profile`, and A's nausea day as `nudności;<today>` in B's export (B has no nausea row after Phase 2). Each page is one step.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npm run smoke:isolation` exits 0 locally
- CI `smoke` job green

#### Manual Verification:

- Marker collision check: run Phase 3 steps once with A's seed steps disabled and confirm every negative marker is absent and every positive marker present (proves markers are not produced by B's own data); restore
- Deliberate break (mandatory, RLS-only reads): `alter policy weight_entries_select_own on public.weight_entries using (true)` → exactly the B `/weight`, `/timeline` and `/summary` steps go red; the export step stays green (it also filters by `user_id`, `src/lib/services/summary-export.ts:98`) — record this as the proof that the export's second layer works; restore with `npx supabase db reset`
- Deliberate break (export): additionally remove `.eq("user_id", userId)` from `exportWeightsPage` (`summary-export.ts:98`) → the export step goes red too; restore both

---

## Phase 4: R2 share lifecycle and pgTAP expiry

### Overview

A's public link shows only A's summary; revoke and account deletion end it without touching B's link; expiry boundaries are proven in pgTAP.

### Changes Required:

#### 1. Share lifecycle steps

**File**: `scripts/smoke-isolation.mjs`

**Intent**: R2 at the HTTP layer with two accounts.

**Contract**: Steps (anonymous unless noted): A's witness link → 200, `no-store`, contains `121,9`/A witness date, contains none of B's markers (`64,2`, B's dose date) and neither email; B's link → 200 with `64,2` and none of A's markers; A (jar A) revokes A's target link → `success=share_revoked`, then target token → 404 `no-store`, witness token → 200; tampered witness token → 404; A's account deletion (moved from the Phase 1 `finally` into an asserted step here, `finally` still covers failures) → A's witness token 404, B's link still 200 with `64,2`; signin as A rejected; B's account deletion → B's token 404. Count of anonymous requests stays ≤ 10.

#### 2. Expiry pgTAP suite

**File**: `supabase/tests/database/summary_share_expiry.test.sql` (new)

**Intent**: Prove the database clock decides expiry, at the boundary, for every allowed lifetime, without sleeping.

**Contract**: One rolled-back transaction, pattern of `summary_share_link.test.sql`. Superuser inserts two accounts with data and, per lifetime (1, 7, 14 days), links whose `created_at` / `expires_at` are rewritten relative to the transaction's constant `now()` (respecting `summary_shares_max_lifetime`): `expires_at = now() + 1 second` → summary returned; `expires_at = now()` → null; `expires_at = now() - 1 second` → null. Also: revoked and expired → null; A's expired link does not affect B's live link; as anon the expired row is still invisible (`count(*) = 0`). Canary (weaken only this rule, lesson "Prove each pgTAP guard fails…"): `create or replace` the function with `s.expires_at >= now()` → the `expires_at = now()` assertion turns non-null; comment that the existing canary in `summary_share_link.test.sql:122-134` covers removing the clause entirely.

### Success Criteria:

#### Automated Verification:

- `npm run test:db` passes with the new suite listed
- `npm run smoke:isolation` exits 0 locally and the 6-table empty-DB loop prints 0
- `npm run lint` passes
- CI `smoke` job green

#### Manual Verification:

- Deliberate break (HTTP, mandatory): locally `create or replace` `shared_summary` with the weights subquery's `where user_id = v_user_id` removed → exactly the "A's link shows none of B's data" step (and the symmetric B-link step) go red; restore with `npx supabase db reset`
- Deliberate break (pgTAP): temporarily change `> now()` to `>= now()` in a local copy of the function (outside the canary) → the boundary assertion fails; restore

---

## Phase 5: Cookbook and test-plan sync

### Overview

Make the pattern reusable and the test plan truthful.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Record the pattern and the new state.

**Contract**: New §6.9 "Proving cross-account isolation over HTTP" (location `scripts/smoke-isolation.mjs`; two jars + anonymous; target vs witness rows; attack → B response → A read-back; positive + negative markers, no drug names; guard; cleanup in `finally`; rate budgets; deliberate break must weaken both layers; command). §6.2: add "move time by rewriting timestamps in the rolled-back transaction, never sleep" with reference `summary_share_expiry.test.sql`. §6.4: mention the guard module. §3 HTTP smoke row: second script and step count. §1 R1/R2 Status → covered; R2 "Assumption to challenge" corrected (expiry clause already had a canary; the boundary did not). §4 Phase 3 Status → done. §5 CI `smoke` row unchanged in meaning.

#### 2. CLAUDE.md commands

**File**: `CLAUDE.md`

**Contract**: One bullet under `## Commands` for `npm run smoke:isolation` (two accounts, local Supabase only, guard, deletes both accounts, runs in CI `smoke` job); note in the `npm run smoke` bullet that both refuse non-local Supabase.

### Success Criteria:

#### Automated Verification:

- `npx prettier --check context/foundation/test-plan.md CLAUDE.md` passes
- `grep -n "6.9" context/foundation/test-plan.md` finds the new section

#### Manual Verification:

- A reader can add a new cross-account step from §6.9 alone (reviewer reads it without the plan)

---

## Testing Strategy

### Unit Tests:

- None new; the guard is exercised by the Phase 1 deliberate break (it is a script entry check, not a pure rule worth a Vitest file).

### Integration Tests:

- `scripts/smoke-isolation.mjs` (HTTP, two accounts) and `summary_share_expiry.test.sql` (pgTAP), both in CI `smoke` job.

### Manual Testing Steps:

1. Run the per-phase deliberate breaks listed above and record outcomes in Progress notes.
2. Run the marker collision check (Phase 3).
3. Run both scripts back to back within one minute and confirm no 429 from `/shared/`.

## Performance Considerations

Adds roughly 60-70 HTTP requests and a few seconds to the `smoke` job. Rate budgets above are the real limit.

## Migration Notes

None. No schema change; the pgTAP suite rolls back.

## References

- Research: `context/changes/cross-account-http-proof/research.md`
- Step format and helpers: `scripts/smoke.mjs:28-104,454-471`
- pgTAP pattern and canaries: `supabase/tests/database/summary_share_link.test.sql`, `supabase/tests/database/rls_isolation.test.sql`
- CI job: `.github/workflows/ci.yml:29-66`
- Lessons: "Prove each pgTAP guard fails when only its own rule is weakened", "Make CI steps install or pin every tool they call"

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Guard, skeleton, cleanup and CI wiring

#### Automated

- [x] 1.1 `npm run lint` passes (new `.mjs` files included) — cb4e85d
- [x] 1.2 `npm test` and `npx astro check` pass — cb4e85d
- [x] 1.3 `npm run smoke` and `npm run smoke:isolation` both exit 0 against local Supabase — cb4e85d
- [x] 1.4 6-table empty-DB loop prints 0 rows after both scripts — cb4e85d
- [x] 1.5 CI `smoke` job green with the three split steps — 8ce296c

#### Manual

- [x] 1.6 Guard break: non-local `SUPABASE_URL` → exit 2, no request sent, for both scripts — cb4e85d
- [x] 1.7 Cleanup break: skipped B deletion shows `auth.users rows: 1`, restored to 0 — cb4e85d
- [x] 1.8 `finally` break: one failing step, both accounts still deleted — cb4e85d

### Phase 2: R1 writes — B targets A's rows

#### Automated

- [x] 2.1 `npm run lint` passes — 270d083
- [x] 2.2 `npm run smoke:isolation` exits 0 locally — 270d083
- [x] 2.3 CI `smoke` job green — 8ce296c

#### Manual

- [x] 2.4 Doses delete break (code filter + policy) reddens exactly its read-back step — 270d083
- [x] 2.5 Single-layer control stays green, recorded — 270d083
- [x] 2.6 Recommended extra breaks recorded — 270d083

### Phase 3: R1 reads — B's views and export contain none of A's data

#### Automated

- [x] 3.1 `npm run lint` passes — 5c63c3d
- [x] 3.2 `npm run smoke:isolation` exits 0 locally — 5c63c3d
- [x] 3.3 CI `smoke` job green — 8ce296c

#### Manual

- [x] 3.4 Marker collision check passes — 5c63c3d
- [x] 3.5 Weight select-policy break reddens exactly /weight, /timeline, /summary; export stays green — 5c63c3d
- [x] 3.6 Export filter + policy break reddens the export step — 5c63c3d

### Phase 4: R2 share lifecycle and pgTAP expiry

#### Automated

- [x] 4.1 `npm run test:db` passes with the new suite — 3269373
- [x] 4.2 `npm run smoke:isolation` exits 0 and empty-DB loop prints 0 — 3269373
- [x] 4.3 `npm run lint` passes — 3269373
- [x] 4.4 CI `smoke` job green — 8ce296c

#### Manual

- [x] 4.5 `shared_summary` owner-filter break reddens exactly the two link-content steps — 3269373
- [x] 4.6 Boundary break (`>=`) fails the boundary assertion — 3269373

### Phase 5: Cookbook and test-plan sync

#### Automated

- [x] 5.1 Prettier check passes on test-plan.md and CLAUDE.md — 8ce296c
- [x] 5.2 §6.9 present in test-plan.md — 8ce296c

#### Manual

- [x] 5.3 Reviewer can add a cross-account step from §6.9 alone — 8ce296c
