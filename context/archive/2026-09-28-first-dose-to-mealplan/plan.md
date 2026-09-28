# First Dose to Meal Plan Implementation Plan

## Overview

Let a signed-in user log a dose/injection (drug, date) and immediately see, on the same screen, today's cycle-day-matched meal plan — a daily protein goal in grams plus a short list of concrete meals that hit it, respecting their dietary exclusions — with a "today nausea" toggle that narrows the list to lighter, nausea-friendly meals. This is the roadmap's S-03, the PRD's only written user story (US-01) and the slice that proves the product's core hypothesis.

## Current State Analysis

- No dose or meal-plan schema exists yet. `supabase/migrations/` has two migrations, both for `public.profiles` (`20260924225536_create_profiles_table.sql`, `20260927071356_widen_dietary_exclusions.sql`) — no `doses` or `meals` table.
- `src/types.ts:1-8` — `Profile` interface has `weight: number | null`, `goal_weight: number | null`, `dietary_exclusions: DietaryExclusion[]`. `weight` can be `null` on a fresh account (S-01 never forces it) — this plan's protein-goal calculation has no valid input in that case and must degrade gracefully rather than compute garbage.
- `src/pages/dashboard.astro` is a static placeholder ("Welcome, `{user.email}`... this page is only for authenticated users", a link to `/profile`, a sign-out form) — nothing here is preserved; this plan replaces its body.
- `src/pages/profile.astro` + `src/components/profile/ProfileForm.tsx` + `src/pages/api/profile.ts` establish the pattern this plan follows: an Astro page queries Supabase directly in its frontmatter, passes plain props to a React island (`client:load`), the island renders a native `<form method="POST" action="/api/...">`, and the API route validates with `zod`, mutates via the Supabase client, then `context.redirect(...)` back to the same page with a `?success=1` / `?error=...` query param.
- `src/middleware.ts:4` — `PROTECTED_ROUTES = ["/dashboard", "/profile"]` already covers `/dashboard`; no middleware change needed.
- `supabase/migrations/20260924225536_create_profiles_table.sql:17-30` — the RLS pattern to mirror: `enable row level security` + one `create policy "<table>_<op>_own" on public.<table> for <op> to authenticated using/with check (auth.uid() = <owner column>)` per operation.

### Key Discoveries:

- `src/pages/api/profile.ts:7-17` — the exact `zod` + `formData()` + `safeParse` + redirect shape to replicate for the new `/api/doses` route.
- Radix's hidden-input behavior (used for the dietary-exclusions checkboxes, `context/archive/2026-09-27-profile-dietary-exclusions/plan.md`) is not needed here — dose logging is a single drug value + a date input, no multi-select.
- No pure business-logic module exists yet (`src/lib/` only has `supabase.ts`, `utils.ts`, `config-status.ts`) — this plan introduces the first one.

## Desired End State

A signed-in user visiting `/dashboard` with no dose logged sees a simple "log your first dose" form (drug fixed to Ozempic for this pass, plus a date). Submitting it redirects back to `/dashboard`, which now shows: the computed cycle day (1–7, days since that dose date), today's protein goal in grams (weight × 1.2), and a short list of concrete meals (name + protein grams + one-line description) that respect the user's dietary exclusions. A "today nausea" checkbox narrows that list to nausea-friendly meals only, applied via the same page (no separate navigation). A "remove this dose" action lets the user delete an incorrect entry, reverting to the log-dose form. If the user hasn't set a weight yet, the page prompts them to do so in `/profile` instead of showing a bogus protein number. Verified by manual click-through and direct database inspection, consistent with S-01/S-02 (no automated test runner exists in this repo).

## What We're NOT Doing

- No Mounjaro/Wegovy cycle-day formulas or a drug picker — this pass hard-codes `drug: "ozempic"` end to end (schema, type, form). Widening to the other two drugs is future work tracked by the roadmap's Open Question #1; FR-004 isn't "fully implemented" until they're added.
- No nausea history/audit log — the nausea toggle is a same-view filter applied at render time via a query param, not a persisted daily log entry.
- No PATCH/update endpoint for doses — correcting a wrong entry means deleting it and logging a new one. This satisfies the NFR guardrail's literal wording ("can be corrected") without an extra route.
- No external nutrition API integration — meals come from a static seeded catalog. Meal-catalog access is isolated behind one service module (`src/lib/services/mealplan.ts`) so a future API swap touches one file, but no actual integration work happens in this slice.
- No recipe steps or ingredient lists — each meal is a name, a protein-gram figure, and a one-line description only.
- No automated test runner — same precedent as S-01/S-02; automated gates stay `astro check` / `lint` / `supabase db reset`.
- No tapering plan (S-04) or account-deletion (S-05) work — separate roadmap slices.
- No same-day duplicate-dose detection or confirmation prompt — a second same-day entry is just another row; the most recent one drives the plan.

## Implementation Approach

Three phases, following `CLAUDE.md`'s `schema/migration → business logic → API → clients` pattern, with phases 2 and 3 each ending in a directly-verifiable checkpoint (API via `fetch`, UI via click-through) — mirroring S-02's two-phase split.

## Phase 1: Domain schema — doses and meals

### Overview

Add `doses` and `meals` tables with RLS, seed an initial meal catalog, and extend `src/types.ts` with the new shared types.

### Changes Required:

#### 1. Doses and meals migration

**File**: `supabase/migrations/20260928202417_create_doses_and_meals.sql`

**Intent**: Store one row per logged dose (owned by the user, deletable for correction) and a shared, read-only meal catalog tagged for dietary-exclusion and nausea filtering.

**Contract**:

```sql
create table public.doses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  drug text not null check (drug = 'ozempic'),
  dose_date date not null,
  created_at timestamptz not null default now()
);

alter table public.doses enable row level security;

create policy "doses_select_own" on public.doses
  for select to authenticated
  using (auth.uid() = user_id);

create policy "doses_insert_own" on public.doses
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "doses_delete_own" on public.doses
  for delete to authenticated
  using (auth.uid() = user_id);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  protein_g numeric(5, 1) not null,
  description text not null,
  dietary_tags text[] not null default '{}'::text[],
  nausea_friendly boolean not null default false,
  constraint meals_dietary_tags_allowed_values check (
    dietary_tags <@ array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[]
  )
);

alter table public.meals enable row level security;

create policy "meals_select_authenticated" on public.meals
  for select to authenticated
  using (true);
```

`dietary_tags` lists the exclusion categories a meal is **safe for** (e.g. a meal safe for a lactose-intolerant, gluten-free-avoiding user carries `{lactose_intolerance, gluten_free}`). Filtering later checks that a user's active exclusions are a subset of a meal's `dietary_tags`. Seed at least 10 meals in the same migration (plain `insert into public.meals (...) values (...), (...), ...;`) covering enough combinations of the four tags and `nausea_friendly` that every exclusion combination still has nausea-friendly and non-nausea-friendly options left after filtering.

#### 2. Shared types

**File**: `src/types.ts`

**Intent**: Give the client and server one source of truth for the new domain shapes, matching the existing `Profile`/`DietaryExclusion` pattern.

**Contract**: Add `export type Drug = "ozempic";`, `export interface Dose { id: string; dose_date: string; }` (only the fields the UI/business-logic need — `user_id`/`created_at` stay server-side-only), and `export interface Meal { id: string; name: string; protein_g: number; description: string; dietary_tags: DietaryExclusion[]; nausea_friendly: boolean; }`.

### Success Criteria:

#### Automated Verification:

- `npx supabase db reset` applies both new tables and the seed data with no errors
- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Via Supabase Studio or `psql`, confirm `select count(*) from public.meals` returns at least 10 rows and spot-check `dietary_tags` values are drawn only from the four allowed strings
- Attempt (via `psql`, as an authenticated role) to insert a `doses` row with `drug = 'mounjaro'` — confirm the CHECK constraint rejects it

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Business logic and dose API

### Overview

Add the pure cycle-day / protein-goal / meal-filter functions and the `POST`/delete API routes for logging and removing a dose.

### Changes Required:

#### 1. Meal-plan business logic

**File**: `src/lib/services/mealplan.ts`

**Intent**: Isolate the three pure calculations this feature depends on so they're each independently readable and reusable from `dashboard.astro`, and so a future meal-data-source swap only touches this module's internals, not its callers.

**Contract**: Three exported pure functions:

- `cycleDayForDose(doseDate: string, today: Date): number` — returns `1..7`. Contract: `Math.floor((today.getTime() - Date.parse(doseDate)) / 86_400_000) % 7 + 1` (day of the injection itself is cycle day 1; resets to 1 on the next dose's date).
- `proteinGoalForWeight(weightKg: number): number` — returns `Math.round(weightKg * 1.2)`.
- `filterMeals(meals: Meal[], exclusions: DietaryExclusion[], nauseaToday: boolean): Meal[]` — keeps a meal only if every entry in `exclusions` is present in that meal's `dietary_tags`, and (when `nauseaToday`) only if `nausea_friendly` is `true`.

#### 2. Dose logging API

**File**: `src/pages/api/doses.ts`

**Intent**: Accept and persist a new dose row for the signed-in user, following the same validate → mutate → redirect shape as `src/pages/api/profile.ts`.

**Contract**: `export const POST: APIRoute` — validate `{ drug: z.literal("ozempic"), dose_date: <ISO date string> }` from `formData()`, insert into `public.doses` with `user_id: user.id`, redirect to `/dashboard?success=1` (or `?error=...` on validation/Supabase failure, matching the existing message-encoding convention).

#### 3. Dose deletion API

**File**: `src/pages/api/doses/delete.ts`

**Intent**: Let the user remove an incorrect dose entry (the NFR guardrail's correction path).

**Contract**: `export const POST: APIRoute` — read `dose_id` from `formData()`, `delete from public.doses where id = dose_id` via the Supabase client (RLS's `doses_delete_own` policy enforces ownership — no explicit `user_id` check needed in the query itself), redirect to `/dashboard?success=1`.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Sign in, then from the browser devtools console run `fetch('/api/doses', {method:'POST', body:new URLSearchParams({drug:'ozempic', dose_date:'2026-09-28'})})` — confirm the response's final URL is `/dashboard?success=1` and, via Supabase Studio or `psql`, that a `doses` row exists for that user with that date
- Repeat the same `fetch` call again (same-day duplicate) — confirm it succeeds and inserts a second row rather than erroring
- Note the inserted row's `id`, then run `fetch('/api/doses/delete', {method:'POST', body:new URLSearchParams({dose_id:'<id>'})})` — confirm the row is gone
- Attempt the same insert `fetch` with `drug:'mounjaro'` — confirm it's rejected with a redirect to `/dashboard?error=...` (schema validation, not just the DB constraint)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Dashboard UI — dose log, meal plan, nausea toggle

### Overview

Rebuild `dashboard.astro` into the dose-log + meal-plan screen: fetch profile/dose/meal data server-side, compute the plan via Phase 2's functions, and render the log form, the plan, and the nausea toggle and dose-removal action.

### Changes Required:

#### 1. Dashboard data fetch and render

**File**: `src/pages/dashboard.astro`

**Intent**: Query the current user's profile, most recent dose, and the full meal catalog; compute cycle day / protein goal / filtered meals; render the appropriate view for each state (no weight set, no dose logged, plan shown).

**Contract**: In frontmatter, query `profiles` (`weight, goal_weight, dietary_exclusions`), the most recent row from `doses` (`order by dose_date desc, created_at desc limit 1`), and all `meals`. Read `nausea` from `Astro.url.searchParams.get("nausea") === "1"`. Three render states:

1. `weight` is `null` → show a message prompting the user to set their weight in `/profile` (linked), plus the dose-log form if not already logged (weight and dose are independent prerequisites, both can be shown/prompted at once).
2. No dose row → show only the dose-log form (drug fixed to Ozempic, a `<input type="date">` for `dose_date`, native `POST` to `/api/doses`).
3. Dose row exists and `weight` is set → show cycle day, protein goal, the filtered meal list, the nausea checkbox, and a "remove this dose" form (`POST` to `/api/doses/delete` with the dose `id`).

The nausea checkbox is a `<form method="GET" action="/dashboard">` containing the checkbox (`name="nausea"`, `value="1"`) with `onchange="this.form.requestSubmit()"` so toggling it re-renders the page with the query param applied — no client-side framework needed for this control.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Fresh account (weight unset, no dose): `/dashboard` shows the weight-prompt message and the dose-log form, no crash
- Set weight to `70` via `/profile`, then log an Ozempic dose dated today via the dashboard form: page redirects and immediately shows "Cycle day 1", protein goal `84g` (70 × 1.2), and a meal list respecting the account's dietary exclusions
- Toggle "today nausea" on: meal list narrows to only `nausea_friendly` meals (still respecting exclusions); toggle off restores the full filtered list
- Via `psql`/Studio, set that dose row's `dose_date` back 3 days, refresh `/dashboard`: cycle day now reads 4
- Use the "remove this dose" action: page reverts to showing just the dose-log form
- Log a dose, note the wall-clock time from clicking submit to the plan rendering — confirm it feels within the PRD's 1–2s NFR

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None — this repo has no test runner beyond ESLint/`astro check`, matching S-01/S-02 precedent. Correctness of `cycleDayForDose`/`proteinGoalForWeight`/`filterMeals` is covered by Phase 3's manual checks (known date → expected cycle day, known weight → expected gram figure, known exclusions/nausea state → expected meal subset).

### Integration Tests:

- `npm run smoke` remains the existing black-box, auth-only script and is not extended here — unaffected by this change.

### Manual Testing Steps:

1. `npx supabase db reset` to apply the new tables and seed data.
2. Use the browser-console `fetch` calls from Phase 2 to exercise `/api/doses` and `/api/doses/delete` directly (insert, duplicate, delete, rejected drug).
3. Visit `/dashboard` through the three render states (no weight, no dose, full plan) as a real signed-in user.
4. Toggle nausea on/off and confirm the meal list narrows/restores correctly.
5. Back-date a dose via `psql` and confirm the displayed cycle day updates on refresh.
6. Time the save→plan round trip against the 1–2s NFR.

## Performance Considerations

Single-row `profiles`/`doses` queries by user id plus one unfiltered `meals` select (a seeded catalog of ~10–20 rows) — no pagination, indexing, or caching needed at this scale.

## Migration Notes

Both tables are new; no backfill needed. Widening `drug`/cycle-day support to Mounjaro/Wegovy later follows the same drop/recreate CHECK-constraint pattern S-02 used for `dietary_exclusions` — plus a per-drug branch inside `cycleDayForDose`. No data risk in this rollout since no `doses` rows exist yet.

## References

- PRD: `context/foundation/prd.md` (US-01, FR-001–004, FR-006–007, FR-009)
- Roadmap: `context/foundation/roadmap.md` (S-03)
- Foundation this slice builds on: `context/archive/2026-09-24-profile-domain-foundation/plan.md`, `context/archive/2026-09-24-profile-weight-goal/plan.md`, `context/archive/2026-09-27-profile-dietary-exclusions/plan.md`
- Existing API route pattern to mirror: `src/pages/api/profile.ts`
- Existing RLS pattern to mirror: `supabase/migrations/20260924225536_create_profiles_table.sql:17-30`
- Existing page-fetch pattern to mirror: `src/pages/profile.astro`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Domain schema — doses and meals

#### Automated

- [x] 1.1 `npx supabase db reset` applies the new migration with no errors — 850c6ee
- [x] 1.2 `npx astro check` passes — 850c6ee
- [x] 1.3 `npm run lint` passes — 850c6ee

#### Manual

- [x] 1.4 `meals` seed data has at least 10 rows with valid `dietary_tags` values — 850c6ee
- [x] 1.5 CHECK constraint rejects a `doses` row with `drug = 'mounjaro'` — 850c6ee

### Phase 2: Business logic and dose API

#### Automated

- [x] 2.1 `npx astro check` passes — f3c16a7
- [x] 2.2 `npm run lint` passes — f3c16a7

#### Manual

- [x] 2.3 `POST /api/doses` inserts a dose row and redirects to `/dashboard?success=1` — f3c16a7
- [x] 2.4 A same-day duplicate `POST /api/doses` call succeeds and inserts a second row — f3c16a7
- [x] 2.5 `POST /api/doses/delete` removes the targeted row — f3c16a7
- [x] 2.6 `POST /api/doses` with `drug:'mounjaro'` is rejected via `?error=...` — f3c16a7

### Phase 3: Dashboard UI — dose log, meal plan, nausea toggle

#### Automated

- [x] 3.1 `npx astro check` passes — d25b457
- [x] 3.2 `npm run lint` passes — d25b457

#### Manual

- [x] 3.3 Fresh account shows the weight-prompt message and dose-log form with no crash — d25b457
- [x] 3.4 Logging a dose with weight set immediately shows correct cycle day, protein goal, and filtered meal list — d25b457
- [x] 3.5 Nausea toggle narrows/restores the meal list correctly — d25b457
- [x] 3.6 Back-dating a dose updates the displayed cycle day on refresh — d25b457
- [x] 3.7 "Remove this dose" reverts the view to the dose-log form — d25b457
- [x] 3.8 Save-to-plan round trip feels within the 1-2s NFR — d25b457
