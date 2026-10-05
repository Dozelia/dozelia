# Multi-drug Dose Log Implementation Plan

## Overview

Roadmap slice S-06 (M-2): let the user choose Ozempic, Mounjaro or Wegovy when logging a dose. The choice must be validated and stored, and shown back on the dashboard. This unlocks S-07 (per-drug cycle-day rules) and S-08 (per-drug taper ladder). PRD refs: FR-003, US-01.

## Current State Analysis

Ozempic is hard-coded in four places, and all of them must widen together:

- **DB**: `doses.drug text not null check (drug = 'ozempic')`, an inline unnamed check that Postgres auto-names `doses_drug_check` (`supabase/migrations/20260928202417_create_doses_and_meals.sql:4`).
- **Type**: `export type Drug = "ozempic";` (`src/types.ts:10`). `Dose` carries only `id` and `dose_date` (`src/types.ts:12-15`).
- **API**: `drug: z.literal("ozempic")` (`src/pages/api/doses.ts:8`). The value is read with `form.get("drug") as string` (`src/pages/api/doses.ts:17`), so a missing field arrives as `null`.
- **UI**: `<input type="hidden" name="drug" value="ozempic" />` and the label "Dose date (Ozempic)" (`src/pages/dashboard.astro:95-98`).

The dose form only renders when the user has no dose (`showDoseForm = !dose`, `src/pages/dashboard.astro:47`), so there is never a previously used drug to pre-select. The latest-dose query selects only `id, dose_date` (`src/pages/dashboard.astro:25`).

## Desired End State

- A signed-in user with no dose sees three required radio options (Ozempic, Mounjaro, Wegovy), none preselected, plus the date field. Submitting stores the chosen drug.
- Submitting without a drug (for example with the HTML `required` bypassed) redirects with the error "Choose your medication". An unknown value such as `drug=foo` is rejected the same way.
- The database accepts only `ozempic`, `mounjaro` or `wegovy`. Existing `ozempic` rows remain valid.
- The dashboard cycle-day card shows the drug of the latest dose, for example "Mounjaro".

### Key Discoveries:

- Constraint-widening pattern to copy: `supabase/migrations/20260927071356_widen_dietary_exclusions.sql` (drop, then add a named check).
- Error UX pattern: the API redirects to `/dashboard?error=<message>` using the first zod issue's message (`src/pages/api/doses.ts:22-23`).
- The project has no unit-test runner. Verification uses `npm run lint`, `npx astro check`, `npm run build` and a local Supabase migration.

## What We're NOT Doing

- No per-drug cycle-day, next-dose-due or missed-dose window. That is S-07, and the `cycleDayForDose` 7-day logic stays as is.
- No per-drug taper ladder. `/taper` keeps its "Current Ozempic dose" wording and the Ozempic ladder; that is S-08.
- No dose amount (mg) on the dose log.
- No editing of an existing dose's drug, and no dose history list.
- No Postgres enum or lookup table. The allowed values live in a check constraint.
- No default or remembered drug selection.

## Implementation Approach

Keep one runtime source of truth for the drug list (`DRUGS` plus display labels in `src/lib/drugs.ts`). The `Drug` type stays in `src/types.ts` (shared-types convention); `DRUGS` is checked against it with `satisfies`, and `Record<Drug, string>` forces a label for every drug. The zod schema and the radio markup are derived from `DRUGS`. The SQL check duplicates the three values, as the dietary-exclusions constraint already does. The work runs bottom-up: data and API first, then UI.

## Critical Implementation Details

- **Constraint name**: the original check is inline and unnamed, so the migration must drop `doses_drug_check`, the Postgres default `<table>_<column>_check`. Verify the name with `\d public.doses` on a local DB before relying on it. The migration adds the replacement under the explicit name `doses_drug_allowed_values`, so future widenings are unambiguous.

## Phase 1: Data and API

### Overview

Allow the three drugs at the database, type and API-validation layers.

### Changes Required:

#### 1. Migration widening the drug check

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_widen_doses_drug.sql` (new; timestamp at implementation time)

**Intent**: Replace the Ozempic-only check with one that allows all three drugs, keeping existing rows valid. RLS policies are unchanged.

**Contract**: `alter table public.doses drop constraint doses_drug_check;`, then `add constraint doses_drug_allowed_values check (drug in ('ozempic', 'mounjaro', 'wegovy'))`.

#### 2. Drug list and labels

**File**: `src/lib/drugs.ts` (new), `src/types.ts`

**Intent**: Single source for the allowed drugs and their user-facing names. Widen `Drug` and add `drug` to `Dose` so the dashboard can render it.

**Contract**: `src/types.ts`: `export type Drug = "ozempic" | "mounjaro" | "wegovy";` and `Dose` gains `drug: Drug`. `src/lib/drugs.ts` exports `DRUGS` (readonly tuple `["ozempic", "mounjaro", "wegovy"]`, `satisfies readonly Drug[]`, usable by `z.enum`) and `DRUG_LABELS: Record<Drug, string>` (`Ozempic`, `Mounjaro`, `Wegovy`).

#### 3. API validation

**File**: `src/pages/api/doses.ts`

**Intent**: Accept any of the three drugs. Reject a missing or unknown value with a friendly message, using the existing redirect pattern.

**Contract**: `drug: z.enum(DRUGS, { error: "Choose your medication" })` (zod 4 `error` option; the repo is on zod ^4.6.5). The form value may be `null` when no radio is checked, and must fail validation with that message rather than throw.

### Success Criteria:

#### Automated Verification:

- Migration applies cleanly on local Supabase: `npx supabase db reset`
- Linting passes: `npm run lint`
- Type checking passes: `npx astro check`
- Production build succeeds: `npm run build`

#### Manual Verification:

- On the local DB, `insert ... drug = 'mounjaro'` and `'wegovy'` succeed, `'foo'` is rejected by `doses_drug_allowed_values`, and a pre-existing `ozempic` row is untouched
- POST `/api/doses` with `drug=foo` or no `drug` redirects to `/dashboard?error=Choose%20your%20medication`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Dashboard Form and Display

### Overview

Let the user pick the drug in the dose form, and show the stored drug on the dashboard.

### Changes Required:

#### 1. Drug radio group in the dose form

**File**: `src/pages/dashboard.astro`

**Intent**: Replace the hidden `drug` input with a required radio group rendered from `DRUGS`/`DRUG_LABELS`, with nothing preselected. Change the date label from "Dose date (Ozempic)" to "Dose date".

**Contract**: `<fieldset>` with `<legend>Medication</legend>` and three `<input type="radio" name="drug" value={drug} required>`, each with an associated `<label>`, styled like the existing nausea checkbox. Field name `drug` and action `/api/doses` are unchanged.

#### 2. Show the latest dose's drug

**File**: `src/pages/dashboard.astro`

**Intent**: Confirm the stored choice back to the user in the cycle-day card.

**Contract**: The latest-dose query selects `id, dose_date, drug`. The card renders `DRUG_LABELS[dose.drug]` (for example a "Medication" caption above "Cycle day").

### Success Criteria:

#### Automated Verification:

- Linting passes: `npm run lint`
- Type checking passes: `npx astro check`
- Production build succeeds: `npm run build`
- Auth smoke test still passes against the dev server: `npm run smoke`

#### Manual Verification:

- With no dose logged, the form shows three unselected radio options. Submitting without choosing one is blocked by the browser
- Logging a dose as Mounjaro shows "Mounjaro" in the cycle-day card. Repeat for Wegovy and Ozempic (removing the dose in between)
- An existing Ozempic dose logged before this change still renders with "Ozempic"
- Radio group is keyboard-navigable and labels are clickable

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding.

---

## Testing Strategy

### Unit Tests:

- None. The repo has no unit-test runner, and adding one is out of scope for this slice.

### Integration Tests:

- Local Supabase `db reset` applies all migrations in order, which covers the constraint swap.

### Manual Testing Steps:

1. `npx supabase start && npx supabase db reset`, then `npm run dev`.
2. Sign in as a user with no dose. Confirm the three radio options appear and none is checked.
3. Log a Mounjaro dose. Confirm the dashboard shows "Mounjaro" and the cycle day.
4. Remove the dose, then log Wegovy and confirm. Do the same for Ozempic.
5. Use curl or devtools to POST `drug=foo`, then no drug. Confirm the "Choose your medication" error banner.

## Performance Considerations

None. One extra column in an existing single-row query.

## Migration Notes

Forward-only and backward-compatible. Existing rows are all `ozempic` and satisfy the new check. Rolling back would require that no `mounjaro`/`wegovy` rows exist before restoring the old check. Deploy the migration before or together with the app code. Old app code keeps working against the widened constraint.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-06)
- PRD: `context/foundation/prd.md` (FR-003, US-01)
- Pattern: `supabase/migrations/20260927071356_widen_dietary_exclusions.sql`
- Prior change: `context/archive/2026-09-28-first-dose-to-mealplan/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Data and API

#### Automated

- [x] 1.1 Migration applies cleanly on local Supabase: `npx supabase db reset` — 1b0bf47
- [x] 1.2 Linting passes: `npm run lint` — 1b0bf47
- [x] 1.3 Type checking passes: `npx astro check` — 1b0bf47
- [x] 1.4 Production build succeeds: `npm run build` — 1b0bf47

#### Manual

- [ ] 1.5 On the local DB, `insert ... drug = 'mounjaro'` and `'wegovy'` succeed, `'foo'` is rejected by `doses_drug_allowed_values`, and a pre-existing `ozempic` row is untouched
- [ ] 1.6 POST `/api/doses` with `drug=foo` or no `drug` redirects to `/dashboard?error=Choose%20your%20medication`

### Phase 2: Dashboard Form and Display

#### Automated

- [x] 2.1 Linting passes: `npm run lint` — d0dfa02
- [x] 2.2 Type checking passes: `npx astro check` — d0dfa02
- [x] 2.3 Production build succeeds: `npm run build` — d0dfa02
- [x] 2.4 Auth smoke test still passes against the dev server: `npm run smoke` — d0dfa02

#### Manual

- [ ] 2.5 With no dose logged, the form shows three unselected radio options. Submitting without choosing one is blocked by the browser
- [ ] 2.6 Logging a dose as Mounjaro shows "Mounjaro" in the cycle-day card. Repeat for Wegovy and Ozempic (removing the dose in between)
- [ ] 2.7 An existing Ozempic dose logged before this change still renders with "Ozempic"
- [ ] 2.8 Radio group is keyboard-navigable and labels are clickable
