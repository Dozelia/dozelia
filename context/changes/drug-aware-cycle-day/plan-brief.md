# Drug-aware cycle day — Plan Brief

> Full plan: `context/changes/drug-aware-cycle-day/plan.md`

## What & Why

Roadmap slice S-07, the north star of M-2 (FR-004). The cycle day must follow the user's drug — Ozempic, Mounjaro or Wegovy — and show when the next dose is due and whether it is overdue, instead of wrapping back to a fake "day 1" after day 7. Everything downstream (S-09 cycle-day meal plan) depends on this being correct.

## Starting Point

`cycleDayForDose` (`src/lib/services/mealplan.ts:3`) returns `(days % 7) + 1`, ignores the drug, and uses the server's UTC date. The dashboard hides the log-dose form once any dose exists, so a due dose cannot be logged without deleting the previous one. There is no test runner.

## Desired End State

The dashboard shows "Day N" (never wrapping), the next-dose-due date, and one of: on track, due today, overdue by N days (inside the drug's missed-dose window, with the date it closes), or missed (skip it, next dose on the usual day). A doctor note appears after 2+ missed doses, all off-track messaging cites the drug's label plus a "not medical advice" notice, and a "Log next dose" form is always available. The per-drug rule is one sourced table, covered by Vitest boundary tests in CI.

## Key Decisions Made

| Decision          | Choice                                                                        | Why (1 sentence)                                                          | Source  |
| ----------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------- |
| Rule figures      | 7-day cycle for all; missed-dose window 5 d (Ozempic, Wegovy), 4 d (Mounjaro) | From the 2026-10-05 prescribing-information check.                        | Roadmap |
| Past the window   | `missed` state: skip, next dose on `dose_date + 7k`                           | Mirrors all three labels and keeps next-due meaningful at any gap.        | Plan    |
| Window boundary   | Overdue by exactly W days is still inside the window                          | Labels say "within W days".                                               | Plan    |
| Long gap          | Doctor note when ≥ 2 scheduled doses have closed windows (`d > 14 + W`)       | Covers label guidance on restarting after a break with one branch.        | Plan    |
| Logging next dose | Always show the log form, last drug preselected                               | Makes due/overdue actionable; no API/DB change needed.                    | Plan    |
| Wording           | "According to the {Drug} label…" plus not-medical-advice notice               | Factual and attributable; matches the `/taper` precedent.                 | Plan    |
| Testing           | Add Vitest (`npm test`, CI step) with per-drug boundary tests                 | The north-star logic is off-by-one prone; manual checks don't guard S-09. | Plan    |
| "Today"           | Europe/Warsaw calendar date for status and API validation                     | UTC date is off by one for Polish users around midnight.                  | Plan    |
| Wegovy figure     | Re-verify against primary SmPC as a Phase 1 gate                              | Roadmap flags it as read from a search summary.                           | Roadmap |

## Scope

**In scope:**

- `DRUG_CYCLE_RULES` table with sources in `src/lib/drugs.ts`
- Pure `doseCycleStatus` + `todayInWarsaw` in `src/lib/services/cycle.ts`; remove `cycleDayForDose`
- Vitest setup, boundary tests, CI step, `CLAUDE.md` command
- Dashboard status card, extracted `DoseLogForm.astro`, Warsaw date in `POST /api/doses`

**Out of scope:**

- DB changes, dose ladders (S-08), cycle-day meal filtering (S-09), reminders (FR-005)
- Dose history/editing, moved injection days, configurable timezone

## Architecture / Approach

Clinical figures live as data in one drug-keyed table; one pure function maps `(drug, dose_date, today)` to a discriminated union `{ state, cycleDay, nextDoseDue, missedDoses, longGap, … }` using `k = floor(d/7)`, `n = d − 7k` against the drug's window W. The dashboard only maps that union to copy. Date math is done on `YYYY-MM-DD` strings at UTC midnight to stay DST-safe.

## Phases at a Glance

| Phase                                  | What it delivers                                                              | Key risk                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 1. Rule table, status function, Vitest | Sourced rule table, pure status function, boundary tests in CI                | Vitest ↔ Astro 7 `getViteConfig` compatibility (fallback: plain alias config); Wegovy figure differs |
| 2. Dashboard + dose logging            | Status card with label copy, always-available log form, Warsaw "today" in API | Copy clarity on a small card                                                                         |

**Prerequisites:** S-06 merged (done) — doses carry `drug ∈ {ozempic, mounjaro, wegovy}`.
**Estimated effort:** ~1–2 sessions across 2 phases.

## Open Risks & Assumptions

- The usual injection day is assumed to be `last dose_date + 7k`; a user who moved their day per label rules sees dates relative to their last logged dose.
- The "2+ missed doses" doctor-note threshold is a product simplification, not a per-drug label figure.
- If the Wegovy SmPC gives a different window, the table value changes and the roadmap note is updated in Phase 1.

## Success Criteria (Summary)

- A user on any of the three drugs sees a correct, never-wrapping cycle day, next-dose-due date and overdue/missed state.
- Every state boundary for every drug is covered by `npm test` in CI.
- A due or overdue dose can be logged directly from the dashboard.
