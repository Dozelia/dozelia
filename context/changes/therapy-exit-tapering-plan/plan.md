# Therapy-Exit Tapering Schedule Implementation Plan

## Overview

Add a protected `/taper` page where a signed-in user picks their current Ozempic dose strength and sees a suggested, static step-down schedule (FR-010) — one label dose level at a time, 4 weeks per step — under a prominent "informational only, not medical advice" notice. This is the roadmap's S-04, previously blocked on PRD Open Question #2 (the tapering rule); the user delegated the rule on 2026-10-05, so it ships as a clearly-labelled **unverified placeholder** to be confirmed by the user or a clinician.

## Current State Analysis

- The `doses` table stores only `drug` (`'ozempic'` only) and `dose_date` — **no dose strength** (`supabase/migrations/20260928202417_create_doses_and_meals.sql:1-7`). A step-down schedule needs a starting strength, so it is taken as input on the tapering page (user decision) rather than adding a column or touching the S-03 dose log.
- `src/lib/services/mealplan.ts` is the established pattern for pure business logic: small exported functions over plain types, no I/O, imported from pages.
- `src/types.ts` holds shared types (`Drug`, `Dose`, `Meal`, …).
- `src/middleware.ts:4` — `PROTECTED_ROUTES = ["/dashboard", "/profile"]` is the single place protected pages are declared.
- `src/pages/dashboard.astro:171-175` has the "Edit profile" link block where a sibling nav link fits.
- `src/pages/profile.astro` shows the page shell (Layout, `bg-cosmic`, glass card) to mirror.
- No test runner exists in this repo (only ESLint and `astro check`) — consistent with S-01…S-05 precedent.

### Key Discoveries:

- No schema, API route, or auth change is needed: the schedule is static data computed from one GET parameter, so S-05's follow-up ("any new table must `on delete cascade`") is not triggered — this slice adds **no table**.
- A GET form (`<form method="GET" action="/taper">` with a `<select name="dose">`) keeps the page server-rendered with zero client JS; the selected value is validated server-side against the known ladder.
- PRD FR-010 explicitly scopes this to "a simple, static schedule (no automatic dosing changes)".

## Desired End State

A signed-in user opens `/taper` (linked from the dashboard), sees the "not medical advice — agree any change with your prescriber" notice, selects their current Ozempic dose (2, 1, 0.5 or 0.25 mg), and sees a table of relative week ranges stepping down one level every 4 weeks until the lowest level, followed by a final "stop" row. An unauthenticated visitor is redirected to `/auth/signin`. An unknown or tampered `dose` value shows the select with no schedule. Verified by `npx astro check`, `npm run lint`, and a manual click-through.

## What We're NOT Doing

- No schema or migration changes, and no changes to the dose log (S-03) — dose strength is not persisted.
- No automatic dosing changes, reminders, or notifications — the page is informational only (PRD FR-010).
- No calendar dates or start-date input — relative week ranges only (user decision).
- No other drugs (Mounjaro, Wegovy) — `Drug` is `"ozempic"` only today; multi-drug schedules wait on PRD Open Question #1.
- No claim of clinical validity — the rule is a placeholder; the page says so, and the plan records that it needs confirmation.
- No test runner or automated tests — none exists in this repo (S-01…S-05 precedent).

## Implementation Approach

Two phases: first the pure tapering logic and its types (verifiable by type-check and lint, no UI), then the page, route protection, and dashboard link that expose it. Keeping the rule in one small service file means the placeholder is trivial to replace once a clinician confirms the real rule.

## Critical Implementation Details

**The rule is a placeholder, and the UI must say so.** The disclaimer is not decoration: the page must state that the schedule is informational, not medical advice, and not a substitute for the prescriber's guidance, and must not present the step length as a clinical recommendation. The constants (ladder and 4-week step) live in exactly one place — `src/lib/services/taper.ts` — so replacing the rule later is a single-file change.

## Phase 1: Tapering logic and types

### Overview

Add the dose-ladder type and a pure function that turns a starting dose into relative week ranges.

### Changes Required:

#### 1. Shared types

**File**: `src/types.ts`

**Intent**: Give the tapering feature a typed vocabulary alongside the existing shared types.

**Contract**: Export `type OzempicDoseMg = 0.25 | 0.5 | 1 | 2` and `interface TaperStep { weekStart: number; weekEnd: number; doseMg: OzempicDoseMg | null }` where `doseMg: null` denotes the final "stop" row.

#### 2. Tapering service

**File**: `src/lib/services/taper.ts`

**Intent**: Single home for the placeholder rule: the label dose ladder and the 4-week step length, plus a pure schedule builder and an input guard, following `mealplan.ts`'s plain-function style.

**Contract**: Export `TAPER_DOSE_LADDER_MG` (ascending `[0.25, 0.5, 1, 2]`), `TAPER_STEP_WEEKS = 4`, `parseTaperDose(raw: string | null): OzempicDoseMg | null` (returns the matching ladder value for an exact string match like `"0.5"`, else `null`), and `taperScheduleFor(startMg: OzempicDoseMg): TaperStep[]`. The schedule holds each level from `startMg` down to `0.25` for `TAPER_STEP_WEEKS` weeks each (consecutive 1-based inclusive week ranges), then appends one final step with `doseMg: null` starting the week after the last held level and spanning a single week label. Example: `startMg = 1` → weeks 1–4 at 1 mg, weeks 5–8 at 0.5 mg, weeks 9–12 at 0.25 mg, then stop from week 13.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Reading `taperScheduleFor(2)` against the contract yields 4 held levels (16 weeks) plus a stop row, and `taperScheduleFor(0.25)` yields one held level plus a stop row (checked by reasoning or a temporary scratch script — nothing is committed for it)
- `parseTaperDose("3")` and `parseTaperDose(null)` return `null`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: `/taper` page, route protection, and dashboard link

### Overview

Expose the schedule on a protected, server-rendered page with the disclaimer, and link to it from the dashboard.

### Changes Required:

#### 1. Tapering page

**File**: `src/pages/taper.astro`

**Intent**: A protected page that shows the not-medical-advice notice, a dose select (GET form), and — when a valid dose is selected — the week-by-week schedule table, mirroring `profile.astro`'s shell (Layout, `bg-cosmic`, glass card).

**Contract**: Read `Astro.url.searchParams.get("dose")`, run it through `parseTaperDose`, and when non-null render `taperScheduleFor(dose)` as rows ("Weeks {weekStart}–{weekEnd}" → "{doseMg} mg, once weekly", and the final row as a "stop" row). The `<select name="dose">` lists the four ladder values with the current value preselected; the form is `method="GET" action="/taper"`. The page also includes a prominent notice stating the schedule is informational only, not medical advice, and to agree any dose change with the prescriber, plus a short line that the schedule is a placeholder pending confirmation. A "Back to dashboard" link mirrors `profile.astro`. The page uses `Layout` and Tailwind utility classes only, and no React island.

#### 2. Protect the route

**File**: `src/middleware.ts`

**Intent**: Require sign-in for `/taper` like the other health pages.

**Contract**: Add `"/taper"` to `PROTECTED_ROUTES`.

#### 3. Dashboard link

**File**: `src/pages/dashboard.astro`

**Intent**: Make the page discoverable from the dashboard next to the existing profile link.

**Contract**: Add a link to `/taper` (e.g. "Therapy exit plan") in the block around the "Edit profile" link, styled with the same `text-purple-300 hover:underline` classes.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes
- `npm run build` succeeds

#### Manual Verification:

- Signed out, opening `/taper` redirects to `/auth/signin`
- Signed in, `/taper` shows the notice and the dose select with no schedule until a dose is chosen
- Choosing 1 mg shows weeks 1–4 at 1 mg, 5–8 at 0.5 mg, 9–12 at 0.25 mg, then a stop row; choosing 2 mg shows 16 held weeks plus stop
- Choosing 0.25 mg shows a single held step plus stop
- A tampered URL such as `/taper?dose=9` shows the select with no schedule and no error
- The dashboard shows the new link and it opens `/taper`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None — this repo has no test runner beyond ESLint and `astro check`, matching S-01…S-05 precedent. The schedule builder is pure and small, and its behaviour is covered by the manual checks above.

### Integration Tests:

- `npm run smoke` stays the existing auth-only black-box script and is not extended.

### Manual Testing Steps:

1. `npm run dev`, sign in with a test account, open `/dashboard`, and follow the new link to `/taper`.
2. Pick each dose (2, 1, 0.5, 0.25 mg) and compare the table against the rule.
3. Try `/taper?dose=9` and a signed-out visit to `/taper`.

## Performance Considerations

None — a pure in-memory computation over at most four rows, server-rendered.

## Migration Notes

No schema changes, so nothing to migrate. When a clinician confirms or replaces the rule, only `src/lib/services/taper.ts` (and the placeholder wording on the page) changes. If a future change ever persists tapering data in a table, that table must reference `auth.users` with `on delete cascade` so the S-05 account deletion keeps purging a complete inventory.

## References

- PRD: `context/foundation/prd.md` (FR-010; Open Question #2)
- Roadmap: `context/foundation/roadmap.md` (S-04)
- Service pattern to mirror: `src/lib/services/mealplan.ts`
- Page shell to mirror: `src/pages/profile.astro`
- Protected routes: `src/middleware.ts:4`
- Dashboard link block: `src/pages/dashboard.astro:171-175`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Tapering logic and types

#### Automated

- [x] 1.1 `npx astro check` passes — 428cc7d
- [x] 1.2 `npm run lint` passes — 428cc7d

#### Manual

- [x] 1.3 Reading `taperScheduleFor(2)` against the contract yields 4 held levels (16 weeks) plus a stop row, and `taperScheduleFor(0.25)` yields one held level plus a stop row (checked by reasoning or a temporary scratch script — nothing is committed for it) — 428cc7d
- [x] 1.4 `parseTaperDose("3")` and `parseTaperDose(null)` return `null` — 428cc7d

### Phase 2: `/taper` page, route protection, and dashboard link

#### Automated

- [x] 2.1 `npx astro check` passes — 14b61c0
- [x] 2.2 `npm run lint` passes — 14b61c0
- [x] 2.3 `npm run build` succeeds — 14b61c0

#### Manual

- [x] 2.4 Signed out, opening `/taper` redirects to `/auth/signin` — 14b61c0
- [x] 2.5 Signed in, `/taper` shows the notice and the dose select with no schedule until a dose is chosen — 14b61c0
- [x] 2.6 Choosing 1 mg shows weeks 1–4 at 1 mg, 5–8 at 0.5 mg, 9–12 at 0.25 mg, then a stop row; choosing 2 mg shows 16 held weeks plus stop — 14b61c0
- [x] 2.7 Choosing 0.25 mg shows a single held step plus stop — 14b61c0
- [x] 2.8 A tampered URL such as `/taper?dose=9` shows the select with no schedule and no error — 14b61c0
- [x] 2.9 The dashboard shows the new link and it opens `/taper` — 14b61c0
