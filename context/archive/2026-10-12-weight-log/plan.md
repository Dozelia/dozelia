# Weight log with a trend Implementation Plan

## Overview

Roadmap slice S-36 (PRD MS-01, FR-009). A signed-in user can log their weight on a date at a new page `/weight`, see their entries newest first, and see the change in kg since the previous entry. Wrong or duplicate entries are corrected by edit or delete. Weight entries become a stored history in a new table, owner-only and removed with the account.

## Current State Analysis

- Weight is a single `profiles.weight` column (and `goal_weight`), set on `/profile` and validated in `src/pages/api/profile.ts:9-12` (`^\d{1,3}(\.\d)?$`, 30–300 kg).
- Doses are the pattern to mirror: table with owner-only RLS (`supabase/migrations/20260928202417_create_doses_and_meals.sql`, update policy in `20261012130000_doses_update_own.sql`), routes `src/pages/api/doses.ts`, `doses/update.ts`, `doses/delete.ts` (form POST, zod, redirect with `?error=`/`?success=` codes), query and view helpers in `src/lib/services/doses.ts`, list UI in `src/components/DoseHistory.astro` and `DoseLogForm.astro`.
- Polish messages live in one catalogue, `src/lib/errors.ts` (`ERROR_MESSAGES`, `SUCCESS_MESSAGES`, `*_COPY` constants); `src/lib/copy-scan.repo.test.ts` and `color-scan.repo.test.ts` scan every page and component.
- `supabase/tests/database/account_deletion_cascade.test.sql` discovers user tables from the catalog and **fails** if a new table has no seeded row for both accounts; `rls_isolation.test.sql` is a hand-written two-account proof (`plan(28)`) that needs new assertions per table.
- Protected routes are the `PROTECTED_ROUTES` list in `src/middleware.ts:4`.

## Desired End State

`/weight` (protected) shows a form (date, weight in kg) and a list of entries, newest first, each with date, weight and "change since previous entry" or "first entry". Each row has edit and delete. A second entry for an already used date is refused with a Polish message. The new table fails the build if it lacks RLS isolation or deletion cascade. Verified by `npm test`, `npm run test:db`, lint, `npx astro check`, build and smoke.

### Key Discoveries:

- `src/pages/api/profile.ts:9-12` weight rule is local to the route; reuse it from a shared place so the log and the profile cannot drift.
- `src/lib/services/doses.ts:35-49` fetches `LIMIT + 1` rows to detect overflow; the extra row doubles as the "previous entry" of the last shown row.
- `src/lib/errors.ts` `validationErrorCode` turns zod messages into catalogue codes, so new zod messages must be new catalogue keys.
- Lesson "Use todayInWarsaw for every calendar today": entry-date future check must use `todayInWarsaw` (`src/lib/services/cycle.ts`).
- Lesson "Format decimals with pl-PL for display, parse only normalized values": display via `formatPlDecimal` (`src/lib/utils.ts`), form uses `type="number" step="0.1"`.
- Lesson "Prove each pgTAP guard fails when only its own rule is weakened" applies to the new isolation and unique assertions.
- Lesson "Merge shared variant classes through cn()" and the colour rule (tokens only, no palette classes; `warning` never as text) apply to the new components.

## What We're NOT Doing

- Not changing `profiles.weight`, the protein target or its limits (S-37). Profile weight stays as the starting value; the log does not write to it.
- No chart, goal-weight comparison, averages, targets or any advice or interpretation of the trend (neutral numbers only; no medical content).
- No nausea, symptom or doctor-summary features (S-38 to S-40).
- No dashboard restructuring; only one navigation link is added.
- No import/export, units other than kg, or time of day.
- Applying the migration to production is a human step (recorded as FOLLOW-UP).

## Implementation Approach

Three phases, bottom up: database with its proofs, then logic and API, then the page. Mirror the dose pattern file for file so reviewers recognise it. One entry per user per date (unique constraint) removes ambiguity about "previous entry" and gives duplicates a clear refusal. "Previous entry" means the next-older date for the same user.

## Phase 1: Weight entries table with RLS proofs

### Overview

Create the table and prove isolation, cascade and uniqueness in pgTAP.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261012140000_create_weight_entries.sql`

**Intent**: Store one weight per user per calendar date, visible and changeable only by its owner, deleted with the account.

**Contract**: table `public.weight_entries (id uuid pk default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, entry_date date not null, weight_kg numeric(4,1) not null check (weight_kg between 30 and 300), created_at timestamptz not null default now(), constraint weight_entries_user_date_key unique (user_id, entry_date))`. RLS enabled; four separate policies for `authenticated` (select/insert/update/delete own, `auth.uid() = user_id`; insert and update with `with check`). The unique constraint's index serves the `user_id, entry_date desc` list query. The CHECK range is the same 30–300 as the TS rule (lesson: change SQL check and TS source together; Phase 2 states the link in a comment).

#### 2. Cascade proof

**File**: `supabase/tests/database/account_deletion_cascade.test.sql`

**Intent**: Seed one weight entry for each of the two accounts so the catalog-driven precondition passes, and assert it for the new table.

**Contract**: add `weight_entries` to the `set_has` discovery assertion, seed rows for both accounts before the preconditions, add survive/gone assertions for B/A, update `plan(n)`. No hard-coded table list is introduced.

#### 3. Isolation proof

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Prove B cannot select, insert as, update, re-assign or delete A's weight entries, A still can for their own, and anon sees none; add canaries.

**Contract**: mirror the doses assertions (as B, as A, as anon); canaries with an open select policy and an open update policy that turn the matching assertions red; update `plan(n)`.

#### 4. Uniqueness proof

**File**: `supabase/tests/database/weight_entries_unique.test.sql` (new)

**Intent**: Prove the same user cannot hold two entries on one date, another user can use that date, and the weight range check rejects 29.9 and 300.1 and accepts 30 and 300.

**Contract**: pgTAP file in the same style as `dose_duplicate_guard.test.sql`; each assertion states which single rule it guards (lesson on canaries: weaken only that rule in a recorded local sanity run).

### Success Criteria:

#### Automated Verification:

- Migration applies on a fresh local database and pgTAP suite passes: `npx supabase db reset && npm run test:db`
- Removing the unique constraint (local sanity run) turns the uniqueness assertion red, and an open select policy turns the isolation canary red
- Cascade test fails if the new table is not seeded (confirmed by temporarily dropping the seed)

#### Manual Verification:

- Migration SQL reviewed: RLS on, four per-operation policies, no policy for `anon`

---

## Phase 2: Weight logic, copy and API routes

### Overview

Shared validation, trend calculation, Polish copy, and the create/update/delete routes.

### Changes Required:

#### 1. Weight service

**File**: `src/lib/services/weights.ts` (+ `weights.test.ts`)

**Intent**: One place for the weight field rule, the entry schema, the history query and the trend.

**Contract**: export `WeightKgSchema` (the rule now in `profile.ts`, same codes `weight_format`, `weight_range`); `WeightFieldsSchema = { entry_date: YYYY-MM-DD matching the regex and a real calendar date (e.g. 2026-02-30 refused) → existing code date_invalid, not after todayInWarsaw → code weight_date_in_future, weight: WeightKgSchema }` (the existing `date_in_future` text says "Data dawki", so the weight log gets its own key); `weightHistoryQuery(supabase)` ordered by `entry_date desc`, limit `WEIGHT_HISTORY_LIMIT + 1` (90 + 1); `weightHistoryView(rows)` returning `{ entries: { id, entry_date, weight_kg, change: number | null }[], truncated }` — at most `WEIGHT_HISTORY_LIMIT` entries shown; the extra (91st) row is used only to compute `change` of the 90th row and then dropped, and `truncated` is true when it exists, so the last shown row is never mislabelled as the first entry (a row shows "pierwszy wpis" only when it is the user's oldest entry overall); where `change` is the difference to the next-older row in tenths of kg converted back (no float noise: compute in integer tenths) and `null` for the oldest row; `formatWeightChange(change)` → `"+0,5 kg"`, `"−1,2 kg"`, `"bez zmian"`, `formatWeightKg(kg)` via `formatPlDecimal`. Add `WeightEntry` to `src/types.ts`.

#### 2. Profile route reuses the shared rule

**File**: `src/pages/api/profile.ts`

**Intent**: Import `WeightKgSchema` instead of the local `decimalKg`, with no change in behaviour.

**Contract**: same accepted/rejected inputs and error codes as before (existing profile behaviour unchanged).

#### 3. Copy catalogue

**File**: `src/lib/errors.ts`

**Intent**: Polish text for the weight log, neutral statements only.

**Contract**: new `ERROR_MESSAGES` keys `weight_date_in_future`, `weight_duplicate`, `weight_invalid`, `weight_delete_failed`; new `SUCCESS_MESSAGES` keys `weight_saved`, `weight_updated`, `weight_deleted`; new `WEIGHT_LOG_COPY` constants (heading, empty state, "first entry" label, change label, truncated note, edit/delete/submit labels). Unit test in `errors.test.ts` covers the new keys; `weightSaveErrorCode` maps Postgres `23505` to `weight_duplicate`, other errors to `save_failed`. Both create and update use it, so moving an entry onto an occupied date also yields `weight_duplicate`.

#### 4. Routes

**Files**: `src/pages/api/weights.ts`, `src/pages/api/weights/update.ts`, `src/pages/api/weights/delete.ts`

**Intent**: Create, correct and remove an entry for the signed-in user; redirect to `/weight` with a catalogue code.

**Contract**: `export const prerender = false`, uppercase `POST`, zod validation, `createClient` null → `service_unavailable`, no user → `not_signed_in`; update and delete filter by `id` and `user_id` and an update matching 0 rows → `weight_invalid`; raw DB errors only to `console.error`, never in the URL. Same shape as the dose routes.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Weight tests cover: 30 and 300 accepted, 29.9 / 300.1 / "82,5" / "abc" rejected, future date rejected, today accepted, change calculation (including 0.1 steps without float noise, a gap in dates, the oldest row, a single row, 91 rows: the 90th shows a change and is not "first entry"), impossible calendar date rejected, pl-PL formatting and sign, and `weightSaveErrorCode` for `23505`

#### Manual Verification:

- With the dev server, POST to `/api/weights` as a signed-in test user redirects to `/weight?success=weight_saved`, and a second POST for the same date redirects with `error=weight_duplicate` (verified by curl)

---

## Phase 3: The /weight page and navigation

### Overview

Page, list with edit and delete, protected route, dashboard link, smoke coverage.

### Changes Required:

#### 1. Components

**Files**: `src/components/WeightLogForm.astro`, `src/components/WeightHistory.astro`

**Intent**: A date + kg form (reused for create and edit) and the newest-first list with the change per row, edit and delete per row, empty state and overflow note, mirroring `DoseLogForm.astro` and `DoseHistory.astro`.

**Contract**: colours only from the tokens in `src/styles/global.css`, merged with `cn()`; input `type="number" step="0.1" min="30" max="300"`, date input `max` = today; row buttons carry screen-reader labels naming the entry; first entry shows "pierwszy wpis" and no number; change is a neutral number with no colour or icon meaning.

Edit mechanism: each row has a per-row edit toggle that reveals `WeightLogForm` prefilled (hidden `weight_id`, distinct `idPrefix` per row, as `DoseHistory.astro` does with `edit-${id}-`), posting to `/api/weights/update`; delete is a small form posting to `/api/weights/delete`. No new client-side JS.

#### 2. Page, route protection and link

**Files**: `src/pages/weight.astro`, `src/middleware.ts`, `src/pages/dashboard.astro`

**Intent**: Render the page for a signed-in user; add `/weight` to `PROTECTED_ROUTES`; add one "Dziennik wagi" link beside the existing profile and taper links.

**Contract**: page reads `?error` / `?success` through the catalogue helpers; Supabase unconfigured shows the existing unavailable pattern; dashboard changes limited to the single link.

#### 3. Smoke test

**File**: `scripts/smoke.mjs`

**Intent**: Extend the auth-flow smoke with a weight entry: create, see it listed, duplicate refused, delete; the run still ends by deleting the account.

**Contract**: new steps only; existing steps and the account-deletion ending unchanged.

### Success Criteria:

#### Automated Verification:

- Lint, type check and unit tests pass: `npm run lint && npx astro check && npm test` (includes colour and copy repo scans)
- Build passes: `npm run build`
- Smoke passes against a running server with local Supabase: `npm run smoke`
- Unauthenticated `curl -i /weight` redirects to `/auth/signin`

#### Manual Verification:

- Signed-in `curl` of `/weight` after two entries shows the newer entry first with the signed change, and the older one as "pierwszy wpis"
- Layout, focus outlines and dark mode of the new page look right in a browser (browser-only; listed under NEEDS HUMAN CHECK)

---

## Testing Strategy

### Unit Tests:

- Weight rule boundaries, date rule, change calculation, formatting, catalogue keys and error mapping.

### Integration Tests:

- pgTAP: isolation between two accounts, cascade on account deletion, unique date per user, range check.
- Smoke: create, list, duplicate, delete over HTTP.

### Manual Testing Steps:

1. Sign in, open `/weight`, log two weights on different dates, check order and change.
2. Log a second weight for an existing date and confirm the refusal message.
3. Edit a date so the order flips and confirm the changes recompute.
4. Delete an entry and confirm the list and changes update.

## Performance Considerations

One indexed query capped at 91 rows per page load; no extra requests on the dashboard.

## Migration Notes

New table only, no data backfill and no change to existing rows. It reaches production only by the human `supabase db push` step.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-36)
- Pattern: `src/lib/services/doses.ts`, `src/components/DoseHistory.astro`, `src/pages/api/doses/update.ts`
- Lessons: `context/foundation/lessons.md`
- Decisions: `context/changes/weight-log/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Weight entries table with RLS proofs

#### Automated

- [x] 1.1 Migration applies on a fresh local database and pgTAP suite passes: `npx supabase db reset && npm run test:db` — feb49bb
- [x] 1.2 Removing the unique constraint (local sanity run) turns the uniqueness assertion red, and an open select policy turns the isolation canary red — feb49bb
- [x] 1.3 Cascade test fails if the new table is not seeded (confirmed by temporarily dropping the seed) — feb49bb

#### Manual

- [x] 1.4 Migration SQL reviewed: RLS on, four per-operation policies, no policy for `anon` — feb49bb

### Phase 2: Weight logic, copy and API routes

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — d6acf5d
- [x] 2.2 Lint passes: `npm run lint` — d6acf5d
- [x] 2.3 Type check passes: `npx astro check` — d6acf5d
- [x] 2.4 Weight tests cover rule boundaries, future date, change calculation, formatting and error mapping — d6acf5d

#### Manual

- [x] 2.5 With the dev server, POST to `/api/weights` redirects to `/weight?success=weight_saved`, and a second POST for the same date redirects with `error=weight_duplicate` (verified by curl) — d6acf5d

### Phase 3: The /weight page and navigation

#### Automated

- [x] 3.1 Lint, type check and unit tests pass: `npm run lint && npx astro check && npm test` — 40d798c
- [x] 3.2 Build passes: `npm run build` — 40d798c
- [x] 3.3 Smoke passes against a running server with local Supabase: `npm run smoke` — 40d798c
- [x] 3.4 Unauthenticated `curl -i /weight` redirects to `/auth/signin` — 40d798c

#### Manual

- [x] 3.5 Signed-in `curl` of `/weight` after two entries shows the newer entry first with the signed change, and the older one as "pierwszy wpis" — 40d798c
- [ ] 3.6 Layout, focus outlines and dark mode of the new page look right in a browser
