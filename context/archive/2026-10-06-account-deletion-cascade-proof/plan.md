# Account Deletion Cascade Proof Implementation Plan

## Overview

Roadmap S-15 (PRD refs MS-02, MS-03): prove automatically, on every change, that deleting an account removes that user's rows from every table holding user data, that the other account's rows survive, and that a new user-linked table without a cascade fails CI. The table list comes from the Postgres catalog, never from a hard-coded list.

## Current State Analysis

- Two tables hold per-user data, both `on delete cascade` from `auth.users`: `public.profiles.id` (`supabase/migrations/20260924225536_create_profiles_table.sql:2`) and `public.doses.user_id` (`supabase/migrations/20260928202417_create_doses_and_meals.sql:3`). `public.meals` is shared reference data with no user column.
- Account deletion is one admin call: `admin.auth.admin.deleteUser(user.id)` (`src/pages/api/account/delete.ts:35`), relying on the supabase-js default `shouldSoftDelete = false`. A hard delete makes GoTrue run `DELETE FROM auth.users`, which is what fires the FK cascades. A soft delete would keep the `auth.users` row (sets `deleted_at`) and cascade nothing — the default is load-bearing but implicit.
- S-14 delivered the harness: `supabase/tests/database/rls_isolation.test.sql` (pgTAP, two accounts inserted into `auth.users`, profiles from the `on_auth_user_created` trigger, rolled-back transaction, in-test helper function, canaries, exact `plan(N)`), `npm run test:db` (`supabase test db`), and a `test:db` step in CI's `smoke` job (`.github/workflows/ci.yml:43`).
- The smoke test (`scripts/smoke.mjs`) signs up, signs in and out against the production preview with a local Supabase; CI already writes `SUPABASE_SERVICE_ROLE_KEY` into `.env`/`.dev.vars` (`.github/workflows/ci.yml:44-48`) but nothing calls the delete route. Nothing tests deletion today.

## Desired End State

- `npm run test:db` runs a second pgTAP file, `supabase/tests/database/account_deletion_cascade.test.sql`, that (1) discovers user-linked tables from the catalog and fails if any lacks a cascade or any user-like column is unlinked, (2) seeds two accounts, deletes A the way GoTrue does, and asserts A has zero rows in every discovered table while B keeps all of theirs, and (3) proves via canaries that each detector turns red.
- The route's hard delete is explicit in code, and CI exercises the real route end to end: the smoke test deletes its account through `/api/account/delete`, and a following CI step asserts `auth.users` and `public.profiles` are empty on the fresh local database (only a hard delete leaves them empty).

### Key Discoveries:

- Supabase's GoTrue hard delete = `DELETE FROM auth.users WHERE id = …`; reproducing that statement in pgTAP is the faithful DB-side equivalent of `deleteUser(id)`.
- `pg_constraint.confdeltype = 'c'` marks `ON DELETE CASCADE`; `confrelid = 'auth.users'::regclass` finds direct links; a recursive walk over cascading FKs finds transitive user tables (e.g. a future child of `profiles`).
- S-14 helper pattern: `create function public.rls_test_affected(...)` inside the test transaction (`rls_isolation.test.sql:10`) — same approach for catalog detector functions so real and canary assertions share one query.
- CI `smoke` job's local DB is fresh and pgTAP runs roll back, so after the smoke run the only user ever created is the smoke user — an "auth.users is empty" assertion is meaningful.

## What We're NOT Doing

- No schema changes or migrations — both existing tables already cascade.
- Not scanning Supabase-managed schemas (`auth`, `storage`, `realtime`, …); only `public`, the app's only schema. Auth-internal tables (identities, sessions) are GoTrue's responsibility.
- No behavioural row sweep for transitive (grandchild) tables: they are covered structurally by detector (b); the sweep covers tables with a direct FK to `auth.users` (all user tables today).
- Not testing against production (roadmap Parked item; open question 2).
- No Storage cleanup — no buckets exist (FOLLOW-UP in decisions.md).
- No RLS-enabled-on-new-tables guard (isolation, S-14 territory; FOLLOW-UP).
- No UI change to the profile/delete flow.

## Implementation Approach

One new pgTAP file reusing S-14's two-account setup, built around three catalog detector functions created inside the rolled-back transaction. Each detector returns offending `schema.table(.column)` names; real assertions expect empty results, canary assertions expect the canary's name. Then close the gap between "SQL delete cascades" and "the app's delete really is a hard delete" with an explicit code argument plus a real end-to-end deletion in CI's existing smoke job.

## Critical Implementation Details

- **State sequencing**: run the structural detectors before creating any canary table, and create canaries only after A's deletion assertions — a seeded no-cascade canary would block `delete from auth.users` (23503) and break the real deletion. The "deletion blocked" canary must therefore target B, as the last assertion before `finish()`.
- **Hard vs soft delete**: the CI empty-table check must run after the smoke step and before `supabase stop`; it is the only check that distinguishes a hard delete from a soft one on the real path (signin is rejected in both cases).

## Phase 1: Catalog-driven cascade proof in pgTAP

### Overview

Add the deletion-cascade pgTAP file; green locally via `npm run test:db`, with canaries proving each detector can fail.

### Changes Required:

#### 1. Deletion cascade test

**File**: `supabase/tests/database/account_deletion_cascade.test.sql` (new)

**Intent**: Prove MS-02 against the real database: every catalog-discovered user table cascades from `auth.users`, deleting account A removes A's rows everywhere, B's rows survive, and a new user table without a cascade fails.

**Contract**: Same frame as `rls_isolation.test.sql` — `begin;` … `select * from finish(); rollback;`, `create extension if not exists pgtap with schema extensions;`, exact `select plan(N);`, distinct fixed UUIDs (e.g. `cccccccc-…` / `dddddddd-…`) and `…@example.test` emails so the two files never collide. Helper functions created in-transaction under `public.` with a `cascade_test_` prefix:

- `cascade_test_noncascading_fks()` — detector (a)+(b): returns every FK in schema `public` whose referenced table is `auth.users` or a `public` table reachable from `auth.users` via cascading FKs, and whose `confdeltype <> 'c'`. Recursive CTE over `pg_constraint`.
- `cascade_test_unlinked_user_columns()` — detector (c): returns `public` table columns of type `uuid` named `user_id`, `owner_id` or ending `_user_id` that are not the referencing column of any FK.
- `cascade_test_user_tables()` — returns `(table regclass, column name)` for every `public` FK to `auth.users(id)`; used by the sweep.
- `cascade_test_tables_without_rows(uid uuid)` — dynamic SQL over `cascade_test_user_tables()`; returns tables where `count(*) where <col> = uid` is 0.
- `cascade_test_tables_with_rows(uid uuid)` — the inverse.

Assertions, in order:

1. `is_empty` noncascading FKs; `is_empty` unlinked user columns.
2. Sanity: discovered user tables include `public.profiles` and `public.doses` (guards a broken detector returning nothing).
3. `diag('Tapering has no table: its deletion is covered only through doses.')`.
4. Seed A and B (profiles via trigger; set a distinguishing `weight` on B; one dose each). Precondition: `is_empty(cascade_test_tables_without_rows(A))` and same for B — a discovered table nobody seeded fails here.
5. `lives_ok` `delete from auth.users where id = A`.
6. `is_empty(cascade_test_tables_with_rows(A))`; `is_empty(cascade_test_tables_without_rows(B))`; B's profile row identity + weight unchanged; B's dose row identity unchanged.
7. Canaries (created after step 6, cumulatively, each asserted right after it is created — detector (a)+(b) share one function and the unseeded sweep lists every user table B has no row in, so a single canary's exact name is only the full result at its own step):
   1. `public.cascade_canary_no_cascade(user_id uuid references auth.users(id))` → `cascade_test_noncascading_fks()` equals exactly {no_cascade}.
   2. `public.cascade_canary_child(profile_id uuid references public.profiles(id))` → noncascading FKs equal exactly {no_cascade, child}.
   3. `public.cascade_canary_unlinked(user_id uuid)` → `cascade_test_unlinked_user_columns()` equals exactly {unlinked.user_id}.
   4. Insert B into `cascade_canary_no_cascade` (seeded, so it is not "without rows").
   5. `public.cascade_canary_unseeded(user_id uuid references auth.users(id) on delete cascade)` → `cascade_test_tables_without_rows(B)` equals exactly {unseeded}.
   6. Last: `throws_ok` `delete from auth.users where id = B` with `'23503'`.

Use `set_eq` with the exact expected names (not counts, not a lone-name `results_eq` against a growing set). The final `plan(N)` is the exact count of assertions written (counted when the file is finished, as in S-14's `plan(22)`).

### Success Criteria:

#### Automated Verification:

- `npm run test:db` passes both files (`rls_isolation` 22/22 and the new file N/N) against a local Supabase (`npx supabase start`)
- Temporarily adding a committed table `public.tmp_no_cascade (user_id uuid references auth.users(id))` via psql makes the new file fail on the noncascading-FK assertion; dropping it returns to PASS
- `npm run test:db` output contains the tapering `diag` line
- `npm run lint`, `npm test`, `npx astro check` still pass

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Real deletion path in CI + docs

### Overview

Make the hard delete explicit in the route and prove in CI that the real `/api/account/delete` removes the account and its data.

### Changes Required:

#### 1. Explicit hard delete

**File**: `src/pages/api/account/delete.ts`

**Intent**: Stop relying on the implicit supabase-js default; a soft delete would silently skip every cascade.

**Contract**: `admin.auth.admin.deleteUser(user.id, false)` with a one-line comment that a soft delete keeps the `auth.users` row and cascades nothing (proved by `supabase/tests/database/account_deletion_cascade.test.sql` and the CI empty-table check). No behaviour change.

#### 2. Smoke test deletes its account

**File**: `scripts/smoke.mjs`

**Intent**: Exercise the real route end to end, and leave no smoke user behind.

**Contract**: After the existing sign-out steps, append: sign in again (302 → `/`); `POST /api/account/delete` with form `confirm=DELETE` (302 → `/?deleted=1`); sign in with the same credentials is rejected (302 → `/auth/signin?error=`). Header comment updated to mention deletion.

#### 3. CI: database ends empty after smoke

**File**: `.github/workflows/ci.yml`

**Intent**: Prove the real route did a hard delete that cascaded — only then are `auth.users` and `public.profiles` empty on the fresh local database.

**Contract**: Add `DB_URL` to the `supabase status -o env` grep; new step after "Run smoke test against production preview" (before `supabase stop`) that runs `psql "$DB_URL"` and fails unless `select count(*) from auth.users` and `select count(*) from public.profiles` and `select count(*) from public.doses` are all 0.

#### 4. Docs

**Files**: `CLAUDE.md`, `README.md`

**Intent**: Keep the command docs truthful.

**Contract**: `CLAUDE.md` `npm run test:db` line also mentions the catalog-driven deletion-cascade proof; `npm run smoke` line and README smoke section mention the account-deletion step and that the server needs `SUPABASE_SERVICE_ROLE_KEY` for it; README CI section mentions the post-smoke empty-database check.

### Success Criteria:

#### Automated Verification:

- `npm run lint`, `npm test`, `npx astro check`, `npm run build` pass
- With local Supabase and a production preview using the local keys incl. `SUPABASE_SERVICE_ROLE_KEY`, `BASE_URL=http://localhost:4321 npm run smoke` passes all steps including deletion
- After that local smoke run, `psql` against the local DB shows no row in `auth.users`, `public.profiles`, `public.doses` for the smoke user
- `npm run test:db` still passes

#### Manual Verification:

- CI run on the PR shows the `smoke` job green, including `test:db`, the smoke deletion steps and the empty-database step

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- None — no pure logic in `src/lib/` changes.

### Integration Tests:

- pgTAP: catalog detectors (real + canaries), two-account delete sweep, B survival, deletion-blocked canary.
- Smoke: real sign-up → delete through the route → sign-in rejected; CI asserts the database is empty afterwards.

### Manual Testing Steps:

1. Open the PR and confirm the CI `smoke` job is green with the new steps visible in the log.

## Performance Considerations

None; a handful of catalog queries in a rolled-back transaction, one extra HTTP step and one psql call in CI.

## Migration Notes

None — no schema change.

## References

- Roadmap item: `context/foundation/roadmap.md` (S-15)
- Prior slice: `context/archive/2026-10-06-rls-isolation-proof/plan.md`, `supabase/tests/database/rls_isolation.test.sql`
- Deletion route: `src/pages/api/account/delete.ts:35`
- Cascades: `supabase/migrations/20260924225536_create_profiles_table.sql:2`, `supabase/migrations/20260928202417_create_doses_and_meals.sql:3`
- CI: `.github/workflows/ci.yml:28-58`
- Decisions log: `context/changes/account-deletion-cascade-proof/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Catalog-driven cascade proof in pgTAP

#### Automated

- [x] 1.1 `npm run test:db` passes both files against a local Supabase — de92f6c
- [x] 1.2 Committed no-cascade table makes the new file fail; dropping it returns to PASS — de92f6c
- [x] 1.3 `npm run test:db` output contains the tapering diag line — de92f6c
- [x] 1.4 lint, unit tests and astro check still pass — de92f6c

### Phase 2: Real deletion path in CI + docs

#### Automated

- [x] 2.1 lint, unit tests, astro check and build pass — 482842b
- [x] 2.2 Local smoke run passes all steps including deletion — 482842b
- [x] 2.3 After local smoke, no smoke-user rows in auth.users, profiles, doses — 482842b
- [x] 2.4 `npm run test:db` still passes — 482842b

#### Manual

- [ ] 2.5 CI smoke job green including test:db, deletion steps and empty-database step
