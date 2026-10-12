# Save the nausea day Implementation Plan

## Overview

Roadmap slice S-38 (PRD MS-02, FR-007). On the dashboard the "Mam dziś nudności" checkbox is today only a page-address toggle (`?nausea=1`). This slice stores it per day in a new owner-only table, so the choice is remembered for that day, pre-selects the light meal plan when the user returns the same day, and the meal plan variant follows it.

## Current State Analysis

- `src/pages/dashboard.astro:66` reads `nausea` from `?nausea=1`; the checkbox form (`dashboard.astro:304-318`) is a GET form auto-submitted by `onchange`; `filterMeals(meals, exclusions, nausea, mealPhase)` in `src/lib/services/mealplan.ts:34` already narrows to `nausea_friendly` meals. The meal-plan logic needs no change.
- The dashboard script (`dashboard.astro:~398-425`) marks every `main form` busy on submit and has a `data-nausea-form` special case for the plan's `aria-busy`.
- Pattern to mirror: `weight_entries` (`supabase/migrations/20261012140000_create_weight_entries.sql`), route `src/pages/api/weights.ts` (form POST, zod, redirect with catalogue codes, raw DB errors to `console.error` only), catalogue `src/lib/errors.ts` (`ERROR_MESSAGES`, `SUCCESS_MESSAGES`).
- pgTAP: `account_deletion_cascade.test.sql` is catalog-driven and fails for an unseeded new table; `rls_isolation.test.sql` is a hand-written two-account proof needing assertions per table; `weight_entries_unique.test.sql` is the style for constraint proofs.
- Lesson "Use todayInWarsaw for every calendar today": the saved day is derived on the server with `todayInWarsaw(new Date())` from `src/lib/services/cycle.ts`, never from a client value and never `new Date()` directly.
- Lesson "Prove each pgTAP guard fails when only its own rule is weakened" applies to the new assertions.
- Lessons on `cn()` and colour tokens apply to any markup touched; the dashboard markup change is limited to the form action and checkbox state.

## Desired End State

A signed-in user ticks "Mam dziś nudności": the day (Warsaw date) is stored, the dashboard reloads with the box ticked and the light meal plan shown. Returning later the same day shows it still ticked. Unticking removes the day. The next calendar day starts unticked. A user with no saved days sees the unticked checkbox and can save. The table is owner-only and removed with the account, proved by the isolation and cascade tests. Verified by `npm test`, `npm run test:db`, lint, `npx astro check`, build and smoke.

## What We're NOT Doing

- Not changing `filterMeals`, meal data, protein limits or any clinical rule; no new medical content.
- No nausea history list, no marking of past or future days (only "today" is saved), no severity or notes.
- No nausea next to doses (S-39) and no doctor summary (S-40).
- `?nausea=1` is no longer read: the saved day is the single source of truth (see decisions).
- No dashboard restructuring beyond the checkbox form.
- Applying the migration to production is a human step (recorded as FOLLOW-UP).

## Implementation Approach

Three phases, bottom up: database with proofs, then service/copy/route, then the dashboard wiring and smoke. One row per user per Warsaw date, primary key `(user_id, day_date)`; a row means "nausea on that day", no row means not. Saving is idempotent (insert, ignore conflict) and clearing is a delete, so no update policy exists.

## Phase 1: Nausea days table with RLS proofs

### Overview

Create the table; prove isolation, cascade and uniqueness in pgTAP.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261012150000_create_nausea_days.sql` (later than `20261012140000`)

**Intent**: Store which calendar days a user reported nausea, visible and changeable only by its owner, deleted with the account.

**Contract**: table `public.nausea_days (user_id uuid not null references auth.users(id) on delete cascade, day_date date not null, created_at timestamptz not null default now(), primary key (user_id, day_date))`. RLS enabled; three separate policies for `authenticated`: select own, insert own (`with check auth.uid() = user_id`), delete own. No update policy and none for `anon`. The primary-key index serves the "today" lookup.

#### 2. Cascade proof

**File**: `supabase/tests/database/account_deletion_cascade.test.sql`

**Intent**: Seed one nausea day per account so the catalog-driven precondition passes, and assert survive/gone.

**Contract**: add `nausea_days` to the `set_has` discovery assertion, seed rows for both accounts, add survive (B) / gone (A) assertions, update `plan(n)`; no hard-coded table list introduced.

#### 3. Isolation proof

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Prove B cannot select, insert as, or delete A's nausea days, A still sees their own, anon sees none.

**Contract**: mirror the weight_entries assertions (as B, as A, as anon); a select-policy canary, an insert-policy canary (permissive `with check (true)` lets B insert as A) and a delete-policy canary each turn only their own assertion red (if another policy also blocks the case, say so in a test comment); assert there is no update path (update affects 0 rows for the owner too); update `plan(n)`.

#### 4. Uniqueness proof

**File**: `supabase/tests/database/nausea_days_unique.test.sql` (new)

**Intent**: Prove one user cannot hold two rows for a date, another user can use that date, and an upsert with ignore-duplicates leaves exactly one row.

**Contract**: same style as `weight_entries_unique.test.sql`; each assertion states which single rule it guards.

### Success Criteria:

#### Automated Verification:

- Migration applies on a fresh local database and pgTAP passes: `npx supabase db reset && npm run test:db`
- Dropping the primary key (local sanity run) turns the uniqueness assertion red; an open select policy, an open insert check and an open delete policy each turn their own isolation canary red; dropping the cascade seed turns the cascade test red

#### Manual Verification:

- Migration SQL reviewed: RLS on, three per-operation policies, no policy for `anon`, no update policy

---

## Phase 2: Nausea service, copy and API route

### Overview

Server-side "today" handling, copy, and the route that saves or clears the day.

### Changes Required:

#### 1. Nausea service

**File**: `src/lib/services/nausea.ts` (+ `nausea.test.ts`)

**Intent**: One place for the toggle input rule and the "is nausea saved for today" lookup.

**Contract**: `NauseaToggleSchema` (`nausea` form value `"1"` → on, absent or `"0"` → off; anything else refused with code `nausea_invalid`); `nauseaTodayQuery(supabase, todayIso)` selecting the row for `todayIso`; `isNauseaToday(rows)` → boolean. Dates always passed in from `todayInWarsaw`.

#### 2. Copy catalogue

**File**: `src/lib/errors.ts`

**Intent**: Polish text for the new outcomes, neutral.

**Contract**: `ERROR_MESSAGES` keys `nausea_invalid`, `nausea_save_failed`; `SUCCESS_MESSAGES` keys `nausea_saved`, `nausea_cleared`; unit test in `errors.test.ts` covers the new keys. Wording is a plain statement ("Zapisano nudności na dziś.", "Usunięto nudności z dzisiaj.", failure text asking to try again); no advice.

#### 3. Route

**File**: `src/pages/api/nausea.ts`

**Intent**: Save or clear nausea for today for the signed-in user and return to the dashboard.

**Contract**: `export const prerender = false`, uppercase `POST`, zod validation; `createClient` null → `service_unavailable`; no user → `not_signed_in`; today = `todayInWarsaw(new Date())` (no date accepted from the client); on: insert `{user_id, day_date}` with upsert `ignoreDuplicates` on `user_id,day_date`; off: delete where `user_id` and `day_date`; DB errors → `console.error` only and `nausea_save_failed`; redirect to `/dashboard?success=...` or `?error=...`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`; they cover form values `1`, `0`, absent accepted and `2`/`true` refused, `isNauseaToday` for no rows and one row, and the 23:30 UTC / 01:30 Warsaw boundary through `todayInWarsaw` (the route cannot be unit-tested; a review check confirms it calls `todayInWarsaw(new Date())` and reads no date from the form)
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- With the dev server and local Supabase, a signed-in POST `nausea=1` to `/api/nausea` redirects to `/dashboard?success=nausea_saved` and a row exists for today's Warsaw date; a second identical POST leaves one row; POST without `nausea` redirects with `nausea_cleared` and the row is gone (curl + database query)

---

## Phase 3: Dashboard wiring and smoke

### Overview

The checkbox reads and writes the saved day; smoke coverage.

### Changes Required:

#### 1. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Pre-select the light meal plan from the saved day and make the toggle persist.

**Contract**: move `const todayIso = todayInWarsaw(new Date())` above the parallel `Promise.all` (it is declared after it today, `dashboard.astro:73`) and add the today lookup (`nauseaTodayQuery(supabase, todayIso)`) to that `Promise.all`; `nausea` is derived from its rows after the block, replacing line 66; `nausea` = a saved row exists for `todayIso`; a failed or empty lookup means `false` (a user with no saved days sees the checkbox unticked and the plan unchanged). The `?nausea=1` read is removed. The nausea form becomes `method="POST" action="/api/nausea"` with the same checkbox (`name="nausea" value="1"`) and `onchange` submit; an unchecked box posts no value, which means clear. The `data-nausea-form` busy handling stays. Markup and classes otherwise unchanged (colour scan stays green).

#### 2. Smoke test

**File**: `scripts/smoke.mjs`

**Intent**: Extend the auth-flow smoke: save nausea, dashboard shows the box checked, clear it, dashboard shows it unchecked; the run still ends by deleting the account.

**Contract**: new steps only; existing steps and the account-deletion ending unchanged. The checkbox renders only when the dashboard shows a plan (a dose and a profile weight exist), and the smoke account has no profile weight, so first add a step saving the profile weight through `POST /api/profile` (`weight=82.5`, empty `goal_weight`, no exclusions), then run the nausea steps after the two dose steps and before the doses are deleted. Assert `checked` on the nausea checkbox after saving and its absence after clearing.

### Success Criteria:

#### Automated Verification:

- Lint, type check and unit tests pass: `npm run lint && npx astro check && npm test` (includes colour and copy repo scans)
- Build passes: `npm run build`
- Smoke passes against a running server with local Supabase: `npm run smoke`
- Unauthenticated `curl -i -X POST /api/nausea` does not write (redirects to sign-in or returns `not_signed_in`)

#### Manual Verification:

- Signed-in `curl` of `/dashboard` after saving shows the checkbox `checked` and only nausea-friendly meals; after clearing it shows unchecked (curl)
- Checkbox look, focus outline and dark mode in a browser (browser-only; listed under NEEDS HUMAN CHECK)

---

## Testing Strategy

### Unit Tests:

- Toggle input rule, today lookup helper, catalogue keys.

### Integration Tests:

- pgTAP: isolation between two accounts, cascade on account deletion, one row per user per date.
- Smoke: save, dashboard state, clear over HTTP.

### Manual Testing Steps:

1. Sign in with a dose logged, tick the box, reload: still ticked, light meals only.
2. Untick: all phase meals return.
3. New user with no saved days: box unticked, tick works.

## Performance Considerations

One extra primary-key lookup per dashboard load, run in parallel with the existing queries.

## Migration Notes

New table only, no backfill. It reaches production only by the human `supabase db push` step; until then the dashboard treats the failed lookup as "not saved" and saving shows a Polish error.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-38)
- Pattern: `src/pages/api/weights.ts`, `supabase/migrations/20261012140000_create_weight_entries.sql`
- Lessons: `context/foundation/lessons.md`
- Decisions: `context/changes/nausea-day-log/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Nausea days table with RLS proofs

#### Automated

- [x] 1.1 Migration applies on a fresh local database and pgTAP passes: `npx supabase db reset && npm run test:db` — 9f93358
- [x] 1.2 Dropping the primary key (local sanity run) turns the uniqueness assertion red; an open select policy, an open insert check and an open delete policy each turn their own isolation canary red; dropping the cascade seed turns the cascade test red — 9f93358

#### Manual

- [x] 1.3 Migration SQL reviewed: RLS on, three per-operation policies, no policy for `anon`, no update policy — 9f93358

### Phase 2: Nausea service, copy and API route

#### Automated

- [x] 2.1 Unit tests pass: `npm test` (toggle rule, today lookup, catalogue keys, Warsaw date boundary) — a49179c
- [x] 2.2 Lint passes: `npm run lint` — a49179c
- [x] 2.3 Type check passes: `npx astro check` — a49179c

#### Manual

- [x] 2.4 With the dev server and local Supabase, POST `nausea=1` to `/api/nausea` redirects with `nausea_saved` and one row exists for today; a repeat leaves one row; POST without `nausea` redirects with `nausea_cleared` and the row is gone (curl + database query) — a49179c

### Phase 3: Dashboard wiring and smoke

#### Automated

- [x] 3.1 Lint, type check and unit tests pass: `npm run lint && npx astro check && npm test` — 7acc119
- [x] 3.2 Build passes: `npm run build` — 7acc119
- [x] 3.3 Smoke passes against a running server with local Supabase: `npm run smoke` — 7acc119
- [x] 3.4 Unauthenticated POST to `/api/nausea` does not write — 7acc119

#### Manual

- [x] 3.5 Signed-in `curl` of `/dashboard` shows the checkbox checked with only nausea-friendly meals after saving, and unchecked after clearing — 7acc119
- [ ] 3.6 Checkbox look, focus outline and dark mode in a browser
