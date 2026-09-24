# Profile Domain Foundation Implementation Plan

## Overview

Add the `profiles` table — `weight`, `goal_weight`, `dietary_exclusions` — with row-level security and an auto-provisioning trigger, plus a shared `Profile` TypeScript type. This is the roadmap's F-01: a schema-only foundation slice, not user-visible on its own, that unblocks S-01 (weight/goal weight input) and S-02 (dietary exclusions input) to run in parallel without a migration or type-shape collision.

## Current State Analysis

- No `supabase/migrations/` directory exists — this repo has never shipped a domain migration; `auth.users` is the only user-identity table today (confirmed via repo search).
- No `profiles` table, no `src/types.ts`, and no code anywhere references "profile" (confirmed via `grep -rn "profile" src supabase`).
- Auth is fully wired: `src/lib/supabase.ts` creates a cookie-based SSR client, `src/middleware.ts` resolves `context.locals.user` on every request and redirects unauthenticated users away from `PROTECTED_ROUTES`. Neither has any hook that provisions a row on signup.
- `CLAUDE.md` mandates: migrations named `YYYYMMDDHHmmss_short_description.sql`, RLS enabled on every new table with granular per-operation per-role policies, and shared entity/DTO types living in `src/types.ts`.

### Key Discoveries:

- `src/pages/api/auth/signup.ts:12` calls `supabase.auth.signUp({ email, password })` — this is the only place a new `auth.users` row is created, and it does nothing beyond that today. A trigger on `auth.users` is the only way to guarantee a `profiles` row exists without touching this route.
- No existing migration to pattern-match against; naming and structure below follow the `CLAUDE.md` convention directly rather than an existing precedent file.

## Desired End State

A single new migration creates `public.profiles` with RLS enabled, a trigger auto-creates one row per new `auth.users` signup, and `src/types.ts` exports a `Profile` type matching the table shape. No UI, no API route, no business logic — verified by applying the migration to a local Supabase instance and confirming the trigger, RLS, and CHECK constraint behave as specified.

### Key Discoveries:

- (see Current State Analysis above — no additional discoveries beyond what's captured there)

## What We're NOT Doing

- No UI for setting weight/goal weight or dietary exclusions — that's S-01 and S-02.
- No meal-plan or business-logic code that reads these columns — that's S-03.
- No DELETE RLS policy on `profiles` — profile rows are removed via `ON DELETE CASCADE` from `auth.users`, owned by S-05's account-deletion flow.
- No expansion of the `dietary_exclusions` allowed-values list beyond what the PRD names explicitly (`lactose_intolerance`, `vegetarian`, `vegan`) — S-02 owns deciding the full UI value set and, if it grows, the follow-up migration to widen the CHECK constraint.
- No unit-conversion support (kg only) — out of PRD scope.

## Implementation Approach

One migration (schema + trigger + RLS) followed by one TypeScript type addition, mirroring the codebase's established `Database changes: schema/migration → ... → clients` pattern from `CLAUDE.md`. Both phases are independently verifiable: the migration via a local `supabase start` + `supabase db reset`, the type via `npx astro check` / `tsc`.

## Phase 1: Profiles schema, trigger, and RLS policies

### Overview

Create the `profiles` table and its supporting trigger and RLS policies in a single migration file.

### Changes Required:

#### 1. Migration file

**File**: `supabase/migrations/20260924225536_create_profiles_table.sql`

**Intent**: Create `public.profiles` keyed 1:1 to `auth.users`, auto-provision a row on signup via trigger, and lock down access to the owning user via RLS — establishing the schema contract that S-01 and S-02 will write to independently.

**Contract**: Table `public.profiles(id uuid primary key references auth.users(id) on delete cascade, weight numeric(5,2), goal_weight numeric(5,2), dietary_exclusions text[] not null default '{}')`, with `dietary_exclusions` constrained to a fixed value set, RLS enabled with SELECT/INSERT/UPDATE policies scoped to `auth.uid() = id`, and an `AFTER INSERT ON auth.users` trigger that inserts the matching `profiles` row.

```sql
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  weight numeric(5, 2),
  goal_weight numeric(5, 2),
  dietary_exclusions text[] not null default '{}'::text[],
  constraint dietary_exclusions_allowed_values check (
    dietary_exclusions <@ array['lactose_intolerance', 'vegetarian', 'vegan']::text[]
  )
);

-- Backfill: idempotent no-op if no auth.users rows predate this migration,
-- closes the gap if a hosted project already has signups from earlier testing.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

#### 2. README update

**File**: `README.md`

**Intent**: `README.md:116` currently states "No database tables or migrations are required — this project uses Supabase Auth's built-in `auth.users` table only." This becomes false once this phase lands; update it so new contributors aren't told something no longer true.

**Contract**: Replace that line with a short note that `supabase/migrations/` now exists and is applied automatically by `npx supabase start` (fresh bootstrap) or `npx supabase db reset` (existing local instance) — no new manual setup step required.

### Success Criteria:

#### Automated Verification:

- `npx supabase start` succeeds and `npx supabase db reset` applies the migration with no errors
- `psql` (or `npx supabase db execute`) confirms `profiles` has RLS enabled: `select relrowsecurity from pg_class where relname = 'profiles';` returns `t`
- Inserting a test row into `auth.users` (via `supabase.auth.signUp` against the local instance, per `npm run smoke` setup) results in exactly one matching `public.profiles` row with `weight`/`goal_weight` null and `dietary_exclusions = '{}'`
- A CHECK-constraint violation is raised when attempting to set `dietary_exclusions` to a value outside `{lactose_intolerance, vegetarian, vegan}`
- `npm run lint` passes (no lint rules apply to `.sql`, but confirms nothing else broke)
- `README.md:116`'s "no migrations required" line no longer appears in the file

#### Manual Verification:

- Sign up a new user via `/auth/signup` against local Supabase and confirm (via Supabase Studio or `psql`) that a `profiles` row was created automatically with the new user's `id`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Shared Profile type

### Overview

Add a `Profile` entity type to `src/types.ts` matching the migration's column shape, so S-01 and S-02 import one shared type instead of each defining their own.

### Changes Required:

#### 1. Shared types file

**File**: `src/types.ts`

**Intent**: Give S-01 and S-02 a single source of truth for the shape of a `profiles` row, matching what the Supabase JS client returns from `select()` (raw column names, no camelCase mapping — no evidence in this codebase of a DTO-mapping layer to justify one).

**Contract**: `export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan";` and `export interface Profile { id: string; weight: number | null; goal_weight: number | null; dietary_exclusions: DietaryExclusion[]; }` — field names and nullability mirror the Phase 1 migration exactly.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes with no type errors
- `npm run lint` passes

---

## Testing Strategy

### Unit Tests:

- None — this slice has no business logic to unit test; correctness is enforced at the database layer (CHECK constraint, RLS, trigger) and verified via the automated checks above.

### Integration Tests:

- Phase 1 verification is direct SQL/psql against local Supabase (per Phase 1's own Success Criteria) — `npm run smoke` is a pure HTTP black-box script (signup/signin/signout via `fetch`, asserting on status/redirect only) and never inspects the database, so it cannot verify RLS, the trigger, or the CHECK constraint. It remains an unrelated, unaffected regression check for the existing auth flow.

### Manual Testing Steps:

1. `npx supabase start`, then `npx supabase db reset` to apply the migration.
2. Sign up a new test user via `/auth/signup`.
3. Inspect `public.profiles` (Supabase Studio or `psql`) and confirm exactly one row exists for that user with `weight`/`goal_weight` null and `dietary_exclusions = '{}'`.
4. Attempt (via `psql`, as the service role) to insert a `dietary_exclusions` value outside the allowed set and confirm it's rejected.

## Performance Considerations

None — single-row lookups by primary key, no indexes beyond the primary key needed at this scale (per roadmap `target_scale`: medium users, low QPS).

## Migration Notes

This is the first domain migration in the project. The migration includes an idempotent backfill (`insert ... on conflict do nothing`) immediately after table creation, so any `auth.users` rows that predate this migration (e.g. from earlier hosted-Supabase testing) still get a `profiles` row — the trigger alone only covers future signups. `on delete cascade` on `profiles.id → auth.users.id` means account deletion (S-05) automatically removes the profile row; no manual cleanup step needed for this table specifically.

## References

- PRD: `context/foundation/prd.md` (FR-008, FR-009)
- Roadmap: `context/foundation/roadmap.md` (F-01)
- Auth signup route: `src/pages/api/auth/signup.ts:12`
- RLS/migration convention: `CLAUDE.md` ("Supabase migrations", "Key conventions")

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Profiles schema, trigger, and RLS policies

#### Automated

- [x] 1.1 `npx supabase db reset` applies the migration with no errors — 6f62ee1
- [x] 1.2 RLS enabled on `profiles` (`pg_class.relrowsecurity = t`) — 6f62ee1
- [x] 1.3 Signup auto-creates exactly one matching `profiles` row with null weight/goal_weight and empty `dietary_exclusions` — 6f62ee1
- [x] 1.4 CHECK constraint rejects a `dietary_exclusions` value outside the allowed set — 6f62ee1
- [x] 1.5 `npm run lint` passes — 6f62ee1
- [x] 1.7 `README.md:116`'s "no migrations required" line no longer appears in the file — 6f62ee1

#### Manual

- [x] 1.6 Sign up a new user via `/auth/signup` against local Supabase and confirm the `profiles` row was created automatically — 6f62ee1

### Phase 2: Shared Profile type

#### Automated

- [x] 2.1 `npx astro check` passes with no type errors — 43d3928
- [x] 2.2 `npm run lint` passes — 43d3928
