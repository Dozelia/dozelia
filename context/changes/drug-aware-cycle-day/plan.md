# Drug-aware cycle day Implementation Plan

## Overview

Roadmap slice S-07 (north star of M-2, FR-004). Replace today's drug-blind, modulo-7 cycle day with a per-drug rule table and a pure status function that yields the cycle day, the next-dose-due date, and an explicit overdue / missed state — never wrapping back to a fake "day 1". Surface it on the dashboard with label-citing copy, and keep the log-dose form available so a due or overdue dose can actually be logged.

## Current State Analysis

- `cycleDayForDose` (`src/lib/services/mealplan.ts:3-7`) returns `(diffDays % 7) + 1`, ignores the drug, and silently wraps to day 1 after day 7. Its only caller is `src/pages/dashboard.astro:55`.
- "Today" is computed from `new Date()` in the server's zone (UTC on Cloudflare Workers) in three places: `mealplan.ts:4`, `dashboard.astro:60` (`todayIso`, form `max`), and the future-date refine in `src/pages/api/doses.ts:13`. For Polish users that is off by one between 00:00 and 01:00/02:00 local time.
- `src/lib/drugs.ts` holds `DRUGS` and `DRUG_LABELS` only — no per-drug rules.
- The dashboard shows the log-dose form only when no dose exists (`dashboard.astro:46`, `showDoseForm = !dose`); once a dose is logged the user cannot log the next one without deleting the previous row. The dashboard already reads the latest dose (`order dose_date desc, created_at desc, limit 1`, `dashboard.astro:25-30`), and `POST /api/doses` simply inserts — so logging further doses needs no API or DB change.
- No test runner exists (`package.json` scripts: dev/build/preview/lint/format/smoke). CI (`.github/workflows/ci.yml`) runs `astro sync`, lint, `astro check`, build, and a smoke job.
- Prescribing-information facts (roadmap M-2 charter, 2026-10-05): all three drugs are once weekly (7-day cycle); missed-dose window is 5 days for Ozempic and Wegovy, 4 days for Mounjaro. The Wegovy figure was read from a search summary and is unverified.

## Desired End State

On `/dashboard`, a user whose latest dose is Ozempic, Mounjaro or Wegovy sees, computed from that drug's rule and today's date in Europe/Warsaw:

- the un-wrapped day since the last dose (`Day N`, with `/ 7` only while inside the cycle),
- the next-dose-due date,
- one of four states — on track, due today, overdue by N days (inside the drug's missed-dose window, with the date the window closes), or missed (window closed: skip it and take the next dose on the usual day, with that date),
- a doctor note when two or more scheduled doses have been missed,
- a "not medical advice" notice, and
- a "Log next dose" form with the last drug preselected.

The per-drug rule lives in one reviewed table with a source link per drug, and table-driven Vitest tests cover every state boundary for every drug and run in CI.

### Key Discoveries:

- `src/lib/services/mealplan.ts:3` — the modulo-7 wrap to remove; nothing else imports `cycleDayForDose`.
- `src/pages/dashboard.astro:46-48` — `showDoseForm` / `showPlan` gating that hides the form after the first dose.
- `src/pages/api/doses.ts:13` — future-date check uses the UTC date; must share the Warsaw "today" so a dose dated "today" in Poland is never rejected.
- `src/pages/taper.astro:21-22` — existing "Informational only — not medical advice." notice wording and style to mirror.
- `src/lib/drugs.ts` — `DRUGS ... satisfies readonly Drug[]` pattern; the rule table follows the same `Record<Drug, …>` shape as `DRUG_LABELS`. S-08 will put its dose ladders alongside, so keep the table drug-keyed and self-describing.
- `context/foundation/lessons.md` (SQL check ↔ TS list in sync) does not bite here: no allowed-value set changes, no migration.

## What We're NOT Doing

- No DB migration or new column (no stored "injection day"; the usual day is derived from the last dose date).
- No dose amounts / dose ladders (S-08) and no titration-step guidance.
- No changing the meal plan by cycle day (S-09) — `filterMeals` is untouched.
- No reminders/notifications (FR-005, parked).
- No dose history list or editing past doses; "Remove this dose" keeps removing the latest dose only.
- No handling of a deliberately moved injection day (labels allow it if doses are ≥ 3 days apart); the usual day is always `last dose_date + 7k`.
- No per-drug long-gap threshold from the labels — the "2+ missed doses" doctor note is a product simplification applied uniformly.
- No user-configurable timezone; Europe/Warsaw is fixed (PRD audience is Poland).

## Implementation Approach

Keep all clinical figures as data in `src/lib/drugs.ts` and all date logic in one pure, framework-free function taking ISO date strings, so it is trivially unit-testable and reusable by S-09. The dashboard only maps the returned discriminated union to copy. Add Vitest via Astro's `getViteConfig` so the `@/` alias works in tests.

State rule (decided in planning), with `d = today − dose_date` in whole calendar days, `L = cycleLengthDays` (7), `W = missedDoseWindowDays`, invariant `0 < W < L`:

| Condition (`k = floor(d / L)`, `n = d − k·L`) | State       | Next-dose-due                       | Notes                                             |
| --------------------------------------------- | ----------- | ----------------------------------- | ------------------------------------------------- |
| `d < L`                                       | `on_track`  | `dose_date + L`                     | cycle day `d + 1` of `L`                          |
| `d ≥ L`, `n = 0`                              | `due_today` | today                               |                                                   |
| `d ≥ L`, `1 ≤ n ≤ W`                          | `overdue`   | scheduled day `s = dose_date + k·L` | overdue by `n`; window closes `s + W` (inclusive) |
| `d ≥ L`, `n > W`                              | `missed`    | `s + L` (next usual day)            | skip the missed dose                              |

- `cycleDay = d + 1` always (never wraps). `daysSinceDose = d`.
- `missedDoses` = number of scheduled days whose window has closed = `n > W ? k : k − 1` (0 when `d < L`). `longGap = missedDoses ≥ 2`, equivalently `d > 2L + W`. Example: Ozempic, `d = 19` → overdue by 5, 1 missed, no note; `d = 20` → missed, 2 missed, doctor note.
- Boundary: overdue by exactly `W` days is still inside the window.
- `d < 0` (cannot happen via the API, defensive only) is clamped to 0.

## Critical Implementation Details

- **Date arithmetic**: do all math on `YYYY-MM-DD` strings parsed as UTC midnight (`Date.parse("2026-10-05")` is UTC) and format back with `toISOString().slice(0, 10)`; never mix in local-zone `Date` getters, or DST will shift results by a day. "Today in Warsaw" is the only place a real `Date` is converted, via `Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" })` (yields `YYYY-MM-DD`), which workerd supports.
- **Wegovy re-verification is a Phase 1 gate**: before the table is committed, the implementer checks the Wegovy missed-dose window against the primary SmPC (medicines.org.uk/emc/product/102093/smpc, section 4.2). If it differs from 5 days, use the label value and update the roadmap M-2 charter note; either way, remove "need re-verification" from the roadmap note for the missed-dose window.

## Phase 1: Rule table, cycle status function and Vitest

### Overview

Introduce the per-drug rule table, the pure `doseCycleStatus` function and its types, remove the modulo-7 function, and add Vitest with boundary tests wired into CI.

### Changes Required:

#### 1. Per-drug rule table

**File**: `src/lib/drugs.ts`

**Intent**: Add the single reviewed source of per-drug cycle rules, each with a source reference, next to `DRUGS` / `DRUG_LABELS`.

**Contract**: `export const DRUG_CYCLE_RULES: Record<Drug, DrugCycleRule>` with `{ cycleLengthDays: 7, missedDoseWindowDays: 5 | 4, source: { label: string; url: string } }` — Ozempic 5 (medicines.org.uk/emc/product/9750/smpc), Wegovy 5 after re-verification (medicines.org.uk/emc/product/102093/smpc), Mounjaro 4 (DailyMed set d2d7da5d-ad07-4228-955f-cf7e355c8cc0). A short comment states the `0 < W < L` invariant the status function relies on. `DrugCycleRule` type goes in `src/types.ts`.

#### 2. Cycle status types

**File**: `src/types.ts`

**Intent**: Shared types for the rule and the status result so the dashboard and S-09 consume one shape.

**Contract**: `DrugCycleRule` (above) and `DoseCycleStatus` — a discriminated union on `state: "on_track" | "due_today" | "overdue" | "missed"`, all variants carrying `cycleDay`, `daysSinceDose`, `cycleLengthDays`, `nextDoseDue` (ISO date), `missedDoses`, `longGap`; `overdue` adds `overdueByDays` and `windowClosesOn` (ISO date); `missed` adds `missedDoseDate` (the scheduled day `s` whose window closed).

#### 3. Status function

**File**: `src/lib/services/cycle.ts` (new)

**Intent**: Pure implementation of the state rule table in "Implementation Approach", plus the Warsaw "today" helper.

**Contract**: `doseCycleStatus(dose: Pick<Dose, "drug" | "dose_date">, todayIso: string): DoseCycleStatus` and `todayInWarsaw(now: Date): string` (returns `YYYY-MM-DD`). No I/O, no `new Date()` inside `doseCycleStatus`.

#### 4. Remove the modulo-7 function

**File**: `src/lib/services/mealplan.ts`

**Intent**: Delete `cycleDayForDose` so the wrapping rule cannot be reused; the dashboard import is switched in Phase 2 (in this phase, temporarily switch the dashboard to `doseCycleStatus(dose, todayInWarsaw(new Date())).cycleDay` so build and `astro check` stay green).

**Contract**: `mealplan.ts` exports only `proteinGoalForWeight` and `filterMeals`.

#### 5. Vitest setup

**Files**: `package.json`, `vitest.config.ts` (new), `.github/workflows/ci.yml`, `CLAUDE.md`

**Intent**: Add a unit-test runner for pure logic and make CI run it.

**Contract**: `vitest` dev dependency; `vitest.config.ts` uses `getViteConfig` from `astro/config` so `@/` resolves (if Astro 7's `getViteConfig` is incompatible with the installed Vitest, fall back to a plain Vitest config with `resolve.alias` `@` → `./src`); script `"test": "vitest run"`; CI `ci` job gets `- run: npm test` after lint; `CLAUDE.md` Commands list gains `npm test` — Vitest unit tests for pure logic in `src/lib/`. Test files are colocated as `*.test.ts` and must pass `npm run lint`.

#### 6. Boundary tests

**File**: `src/lib/services/cycle.test.ts` (new)

**Intent**: Table-driven tests over every drug from `DRUG_CYCLE_RULES` (so a table change re-checks automatically) plus fixed literal cases.

**Contract**: For each drug: `d = 0` (on_track, day 1, next due `+7`), `d = 6` (on_track, day 7), `d = 7` (due_today, day 8 — not day 1), `d = 8` (overdue by 1), `d = 7 + W` (overdue by W, last in-window day), `d = 8 + W` (missed, next due `dose_date + 14`, missedDoses 1, no long gap), `d = 14` (due_today again), `d = 14 + W` (overdue, missedDoses 1), `d = 15 + W` (missed, missedDoses 2, longGap true). Literal cases: Ozempic dose `2026-10-01` today `2026-10-13` → overdue by 5, window closes `2026-10-13`; Mounjaro same dates → missed, next due `2026-10-15`; Ozempic `2026-10-01` today `2026-10-21` → longGap true. A DST-crossing case (dose `2026-10-20`, today `2026-10-27`) → due_today. `todayInWarsaw(new Date("2026-10-05T22:30:00Z"))` → `"2026-10-06"`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Linting passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Production build succeeds: `npm run build`
- No remaining references to `cycleDayForDose`: `grep -rn cycleDayForDose src` returns nothing

#### Manual Verification:

- Wegovy missed-dose window confirmed against the primary SmPC and the table value matches it; roadmap M-2 note updated accordingly
- Each `DRUG_CYCLE_RULES` entry's source URL opens the cited label

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Dashboard status card and always-available dose logging

### Overview

Render the status on the dashboard with label-citing copy and the not-medical-advice notice, keep the log-dose form visible after the first dose, and use the Warsaw "today" everywhere a dose date is validated or defaulted.

### Changes Required:

#### 1. Warsaw "today" in the API

**File**: `src/pages/api/doses.ts`

**Intent**: The future-date check compares against Poland's calendar date, so a dose dated "today" in Poland is accepted between 00:00 and 02:00 local time.

**Contract**: the `dose_date` refine compares against `todayInWarsaw(new Date())`; error message unchanged.

#### 2. Reusable dose-log form

**File**: `src/components/DoseLogForm.astro` (new)

**Intent**: Extract the existing form markup from the dashboard so it serves both the first-dose and next-dose cases.

**Contract**: props `{ todayIso: string; defaultDrug?: Drug; submitLabel: string }`; posts to `/api/doses` with `drug` radios (checked when equal to `defaultDrug`) and `dose_date` (`max` and default value `todayIso`). Styling unchanged from the current form.

#### 3. Dashboard status card and form visibility

**File**: `src/pages/dashboard.astro`

**Intent**: Replace the "Cycle day N / 7" block with the status from `doseCycleStatus(dose, todayInWarsaw(new Date()))`, and always offer the log form once a dose exists.

**Contract**:

- `todayIso` comes from `todayInWarsaw(new Date())`.
- No dose → `DoseLogForm` with `submitLabel="Log dose"` (as today). Dose exists → `DoseLogForm` with `defaultDrug={dose.drug}` and `submitLabel="Log next dose"`, rendered outside the weight-gated `showPlan` block (so it appears with or without a weight), placed after that block and before the "Edit profile" link; the "Remove this dose" button stays inside `showPlan` as today. The status card is likewise rendered outside `showPlan` whenever a dose exists — it does not depend on weight; protein goal, meals and the existing Medication block stay gated on weight as today.
- Card content per state (drug label and dates formatted for display, e.g. `Tue, 13 Oct`):
  - `on_track`: "Day {cycleDay} / {cycleLengthDays}" · "Next dose due {nextDoseDue}".
  - `due_today`: "Day {cycleDay} since your last dose" · "Next dose due today".
  - `overdue`: "Day {cycleDay} since your last dose" · "Overdue by {n} day(s)" · "According to the {Drug} label, a missed dose can still be taken within {W} days of the scheduled day — by {windowClosesOn}."
  - `missed`: "Day {cycleDay} since your last dose" · "According to the {Drug} label, the window for the dose due {missedDoseDate} has closed: skip it and take your next dose on your usual day, {nextDoseDue}."
  - `longGap` (any state): "You have missed several doses. Talk to your doctor before restarting — your dose may need to be adjusted."
  - Whenever state is not `on_track`: the notice "Informational only — not medical advice. Follow your prescriber's instructions." styled like `taper.astro:21`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Linting passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Production build succeeds: `npm run build`
- Smoke test passes against a running server: `npm run smoke`

#### Manual Verification:

- Logging an Ozempic dose dated today shows "Day 1 / 7" and next dose due today + 7
- Back-dating that dose by 7 days (via SQL) shows "due today" and Day 8, never Day 1
- Back-dating by 12 days (Ozempic) shows overdue by 5 with the label-citing copy and notice; the same offset on a Mounjaro dose shows the missed/skip state with the next usual day
- Back-dating by 20 days (Ozempic) shows the missed state plus the doctor note
- With a dose present, the "Log next dose" form is visible with the last drug preselected; submitting it makes the new dose the basis of the card (back to Day 1)
- "Remove this dose" still removes only the latest dose and the card falls back to the previous one
- With no weight set, the status card still shows and the weight prompt still appears

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `doseCycleStatus` across every drug in `DRUG_CYCLE_RULES` at all state boundaries (see Phase 1 §6), including the `W` / `W + 1` edge, the second-cycle repeat, long-gap threshold, and a DST-crossing date pair.
- `todayInWarsaw` at a UTC instant that is already the next day in Warsaw.

### Integration Tests:

- None beyond the existing smoke test (`npm run smoke`), which must keep passing.

### Manual Testing Steps:

1. Sign in, set weight, log an Ozempic dose dated today → Day 1 / 7.
2. `update doses set dose_date = current_date - 12 where id = …` → overdue by 5, label copy, notice.
3. Change that row's `drug` to `mounjaro` → missed, skip to next usual day.
4. Set `dose_date = current_date - 20`, drug `ozempic` → missed + doctor note.
5. Log a next dose via the always-visible form → card resets to Day 1.

## Performance Considerations

None — constant-time date math on one row already fetched.

## Migration Notes

None — no schema change; existing dose rows are interpreted with the new rule on read.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-07, M-2 prescribing-information check)
- PRD: `context/foundation/prd.md` FR-004
- Prior cycle-day contract: `context/archive/2026-09-28-first-dose-to-mealplan/plan.md:142`
- Multi-drug groundwork: `context/archive/2026-10-05-multi-drug-dose-log/plan.md`
- Code: `src/lib/services/mealplan.ts:3`, `src/pages/dashboard.astro:46`, `src/pages/api/doses.ts:13`, `src/lib/drugs.ts`, `src/pages/taper.astro:21`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Rule table, cycle status function and Vitest

#### Automated

- [x] 1.1 Unit tests pass: `npm test`
- [x] 1.2 Linting passes: `npm run lint`
- [x] 1.3 Astro type check passes: `npx astro check`
- [x] 1.4 Production build succeeds: `npm run build`
- [x] 1.5 No remaining references to `cycleDayForDose`

#### Manual

- [ ] 1.6 Wegovy missed-dose window confirmed against the primary SmPC; table and roadmap note updated
- [ ] 1.7 Each `DRUG_CYCLE_RULES` source URL opens the cited label

### Phase 2: Dashboard status card and always-available dose logging

#### Automated

- [x] 2.1 Unit tests pass: `npm test`
- [x] 2.2 Linting passes: `npm run lint`
- [x] 2.3 Astro type check passes: `npx astro check`
- [x] 2.4 Production build succeeds: `npm run build`
- [ ] 2.5 Smoke test passes against a running server: `npm run smoke`

#### Manual

- [ ] 2.6 Ozempic dose dated today shows Day 1 / 7 and next due today + 7
- [ ] 2.7 Dose back-dated 7 days shows due today and Day 8, never Day 1
- [ ] 2.8 Back-dated 12 days: Ozempic overdue by 5 with label copy; Mounjaro missed/skip with next usual day
- [ ] 2.9 Ozempic back-dated 20 days shows missed state plus doctor note
- [ ] 2.10 Log next dose form visible with last drug preselected and resets the card
- [ ] 2.11 Remove this dose falls back to the previous dose
- [ ] 2.12 Status card shows without weight; weight prompt still appears
