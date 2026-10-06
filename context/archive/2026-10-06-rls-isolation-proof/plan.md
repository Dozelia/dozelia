# RLS Isolation Proof Implementation Plan

## Overview

Roadmap slice S-14 (M-4 Privacy proof, PRD refs MS-01, MS-03). Add an automated database test that signs in as two real accounts and proves that account B can neither read nor change account A's `doses` or `profiles` rows, and run it in CI on every push and PR so a failure fails the check.

## Current State Analysis

- Two tables hold per-user data, both with RLS on and a cascade from `auth.users`:
  - `profiles` — policies `select`/`insert`/`update` own row (`auth.uid() = id`); **no delete policy** (`supabase/migrations/20260924225536_create_profiles_table.sql:17-30`). A row is created per user by the `on_auth_user_created` trigger (`:32-46`).
  - `doses` — policies `select`/`insert`/`delete` own rows (`auth.uid() = user_id`); **no update policy** (`supabase/migrations/20260928202417_create_doses_and_meals.sql:61-73`). Allowed `drug` values: `ozempic`, `mounjaro`, `wegovy` (`20261005120000_widen_doses_drug.sql`).
- `meals` is shared reference data readable by any signed-in user (`using (true)`), no user column — out of scope.
- Tapering has no table: the schedule is static (`src/lib/services/taper.ts`) plus the user's own doses, so tapering isolation is proven through `doses` (roadmap S-14 Unknown).
- No test exercises RLS. Vitest only covers pure logic (`vitest.config.ts` includes `src/**/*.test.ts`).
- CI `smoke` job already starts a local Supabase (`.github/workflows/ci.yml`, step "Start local Supabase") and applies all migrations. The Supabase CLI is a devDependency (`package.json`), local Postgres is v17 (`supabase/config.toml:36`).

## Desired End State

- `supabase/tests/database/rls_isolation.test.sql` — a pgTAP test run by `supabase test db` (npm script `npm run test:db`) that, against the real migrated schema with RLS on:
  - creates two real accounts (rows in `auth.users`, profiles created by the existing trigger) and one dose for each;
  - as B (role `authenticated`, JWT `sub` = B): cannot select, insert-as-A, update or delete A's rows in `doses` and `profiles`; A's rows are unchanged afterwards;
  - as `anon`: sees no rows in either table;
  - positive controls: A and B each see exactly their own profile and dose (so "0 rows" can't pass vacuously);
  - canaries: inside the same rolled-back transaction, deliberately open policies make the detectors go red — an open select policy on `doses` and on `profiles` makes B see A's rows, and an open update policy on `doses` lets B change A's dose (1 row affected, A's dose changed) — proving both the read and the write assertions are not vacuous;
  - prints a `diag` line stating tapering has no table and is covered only through `doses`;
  - uses an exact `plan(N)` so a skipped assertion fails the run.
- CI runs `npm run test:db` in the `smoke` job right after the local Supabase starts; a failing assertion fails the job.
- `CLAUDE.md` Commands lists `npm run test:db`.

Verify: `npx supabase start && npm run test:db` passes locally; temporarily opening a policy turns it red.

### Key Discoveries:

- Missing policies (`doses` update, `profiles` delete) mean those operations silently affect 0 rows under RLS rather than erroring — assertions must check row counts and re-read A's data as the owner, not expect an error.
- Insert with a foreign `user_id`/`id` fails the `WITH CHECK` with SQLSTATE `42501` before any unique/PK check.
- `auth.uid()` reads `request.jwt.claims` → `sub`; setting it with `set_config(..., true)` plus `set local role authenticated` mimics a PostgREST request.
- `supabase test db` wraps nothing for you: the test file must `begin;` … `select * from finish(); rollback;` so the canary policies and test accounts never persist.

## What We're NOT Doing

- No change to any migration or RLS policy (proof only; if the test finds a leak, that is a new change).
- No test through PostgREST/supabase-js or the Astro API routes — RLS is enforced in Postgres for the same `authenticated` role the API uses; HTTP-level coverage stays with the smoke test.
- No `meals` coverage (shared reference data by design).
- No tapering table and no claim that one is covered; the test says so in its output.
- The proof runs against the migrations in this repo on a local database, not against production policies (roadmap open question 2: one migration is not yet applied in production); it says nothing about hosted-project drift.
- No account-deletion cascade test (S-15) and no catalog-wide "every user table has RLS" guard (recorded as FOLLOW-UP).
- No branch-protection change (outside the repo; FOLLOW-UP for a human).
- No Admin role coverage (no admin role exists).

## Implementation Approach

pgTAP inside one transaction: set up as the superuser, switch to `authenticated` with per-user claims for each attack, switch back (`reset role`) to read ground truth, then add the canary policies last and roll everything back. Two phases: make the test green locally, then wire CI and docs.

## Critical Implementation Details

- **State sequencing** — the canary policies must be created _after_ every isolation assertion and only inside the test transaction; created earlier it would mask real results. Always `reset role` before setup/ground-truth reads, because `set local role authenticated` persists for the rest of the transaction.
- **Debug & observability** — `supabase test db` needs the local stack running (`npx supabase start`); pgTAP must be enabled at the top of the file (`create extension if not exists pgtap with schema extensions;`).

## Phase 1: Two-account isolation test

### Overview

Write the pgTAP test and the npm script; make it pass against a freshly started local Supabase.

### Changes Required:

#### 1. pgTAP isolation test

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Prove B cannot read or change A's doses or profile, anon sees nothing, owners still see their own rows, and an opened policy is detected.

**Contract**: One transaction: `begin;` → enable pgtap → `select plan(N);` (exact count) → setup as superuser: two `auth.users` rows with fixed UUIDs and distinct emails, set A's profile `weight`, one `doses` row per user → assertions → canaries → `select * from finish(); rollback;`. Assertion matrix (B = role `authenticated`, claims `sub` = B):

| Table    | Operation by B on A's row          | Expectation                                      |
| -------- | ---------------------------------- | ------------------------------------------------ |
| profiles | select where id = A                | 0 rows                                           |
| profiles | insert with id = A                 | `throws_ok` SQLSTATE `42501`                     |
| profiles | update A's weight                  | 0 rows affected; as owner, A's weight unchanged  |
| profiles | delete A's row                     | 0 rows affected; as owner, A's row still exists  |
| doses    | select where user_id = A           | 0 rows                                           |
| doses    | insert with user_id = A            | `throws_ok` SQLSTATE `42501`                     |
| doses    | update A's dose (e.g. `dose_date`) | 0 rows affected; as owner, A's dose unchanged    |
| doses    | delete A's dose                    | 0 rows affected; as owner, A's dose still exists |

Plus: B's unfiltered `select` on each table returns only B's rows; A (as A) sees exactly its own profile and dose (positive controls); `anon` sees 0 rows in both tables; canaries, one after another and last — as superuser create `rls_isolation_canary_doses_select` (`for select to authenticated using (true)` on `doses`), then as B assert A's dose **is** visible; same for `profiles` (`rls_isolation_canary_profiles_select`, A's profile visible); then `rls_isolation_canary_doses_update` (`for update to authenticated using (true) with check (true)` on `doses`), then as B update A's `dose_date` and assert 1 row affected and, as owner, A's dose changed. A `diag(...)` line states: tapering has no table; tapering isolation is covered only through `doses`. Row-affected counts via `with x as (update/delete … returning 1) select count(*) from x`.

#### 2. npm script

**File**: `package.json`

**Intent**: One command to run DB tests locally and in CI.

**Contract**: `"test:db": "supabase test db"`.

### Success Criteria:

#### Automated Verification:

- Local Supabase starts and the DB test passes: `npx supabase start && npm run test:db`
- Lint passes: `npm run lint`
- Unit tests still pass: `npm test`

#### Manual Verification:

- Test goes red on a real leak: temporarily add an open select policy on `doses` (e.g. via `psql postgresql://postgres:postgres@127.0.0.1:54322/postgres`), run `npm run test:db`, see the B→A select assertion fail; drop the policy and see it green again
- `npm run test:db` output contains the tapering `diag` line

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Run on every change

### Overview

Run the DB test in CI and document the command.

### Changes Required:

#### 1. CI step

**File**: `.github/workflows/ci.yml`

**Intent**: Run the isolation proof on every push and PR to master; a failing assertion fails the job.

**Contract**: In job `smoke`, a new step `- run: npm run test:db` directly after `Start local Supabase` (before the build), so the proof runs even if the build later fails and reuses the already running stack.

#### 2. Docs

**File**: `CLAUDE.md`

**Intent**: Agents and contributors know the DB test exists and needs a running local Supabase.

**Contract**: One bullet in `## Commands`: `npm run test:db` — pgTAP tests in `supabase/tests/` against local Supabase (`npx supabase start` first); proves RLS isolation; runs in CI's `smoke` job.

### Success Criteria:

#### Automated Verification:

- Workflow file is valid YAML and contains the step: `grep -n "npm run test:db" .github/workflows/ci.yml`
- Format check passes on changed files: `npx prettier --check .github/workflows/ci.yml CLAUDE.md package.json`

#### Manual Verification:

- CI run on the PR shows the `test:db` step executed with all assertions passing

---

## Testing Strategy

### Integration Tests:

- The pgTAP file itself is the integration test; its positive controls and canaries are the tests-of-the-test.

### Manual Testing Steps:

1. `npx supabase start`, `npm run test:db` → all pass, tapering diag printed.
2. Open a select policy on `doses` manually → re-run → fails; drop it → passes.
3. Push branch, open PR → CI `smoke` job shows the step green.

## Performance Considerations

Adds a few seconds to the `smoke` job; the stack is already running.

## Migration Notes

None. No schema change; the test rolls back everything it creates.

## References

- Roadmap: `context/foundation/roadmap.md` (S-14, M-4 scope anchors MS-01, MS-03)
- PRD: `context/foundation/prd.md` `## Success Criteria` → Guardrails, `## Access Control`
- Policies: `supabase/migrations/20260924225536_create_profiles_table.sql:17-30`, `supabase/migrations/20260928202417_create_doses_and_meals.sql:61-73`
- CI: `.github/workflows/ci.yml` (`smoke` job)
- Decisions: `context/changes/rls-isolation-proof/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Two-account isolation test

#### Automated

- [x] 1.1 Local Supabase starts and the DB test passes: `npx supabase start && npm run test:db` — f90d47c
- [x] 1.2 Lint passes: `npm run lint` — f90d47c
- [x] 1.3 Unit tests still pass: `npm test` — f90d47c

#### Manual

- [x] 1.4 Test goes red on a real leak (temporary open select policy on `doses`), green again after dropping it — f90d47c
- [x] 1.5 `npm run test:db` output contains the tapering `diag` line — f90d47c

### Phase 2: Run on every change

#### Automated

- [x] 2.1 Workflow file contains the step: `grep -n "npm run test:db" .github/workflows/ci.yml` — f90d47c
- [x] 2.2 Format check passes on changed files — f90d47c

#### Manual

- [ ] 2.3 CI run on the PR shows the `test:db` step executed with all assertions passing
