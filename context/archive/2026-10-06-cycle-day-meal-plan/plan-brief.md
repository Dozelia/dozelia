# Cycle-Day Meal Plan — Plan Brief

> Full plan: `context/changes/cycle-day-meal-plan/plan.md`

> ⚠️ **UNREVIEWED PLACEHOLDER RULE — NOT DIETITIAN-VERIFIED.** The per-phase meal rule below was drafted by the agent at the user's request, using only existing meal properties. It has no clinical source and must be approved at the plan gate. The UI carries a "not medical advice" notice.

## What & Why

Roadmap slice S-09 (FR-006, FR-004). The product promises "the plan matches your cycle day", but `filterMeals` ignores the cycle day today. This slice makes the daily meal list on `/dashboard` change with the user's cycle phase.

## Starting Point

S-07 delivered `doseCycleStatus` with a correct, never-wrapping `cycleDay` (7-day cycle for all three drugs). `filterMeals` (`src/lib/services/mealplan.ts:7`) filters only by dietary exclusions and the nausea toggle. The 12 seeded meals carry `protein_g` and `nausea_friendly`.

## Desired End State

The dashboard shows which meal phase applies today and filters "Meals for today" by it, as well as by exclusions and nausea. Overdue/missed users stay in the last phase. A not-medical-advice notice sits under the meal list.

## Key Decisions Made

| Decision                 | Choice                                                                                                                                       | Why (1 sentence)                                                                | Source                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ---------------------- |
| Rule shape               | Three named phases                                                                                                                           | Easy to test and explain; matches the roadmap's example.                        | User                   |
| Phase days               | post-injection 1–2 · mid-cycle 3–5 · pre-next-dose 6–7                                                                                       | User's choice of an even split.                                                 | User                   |
| Per drug                 | Same rule for all drugs                                                                                                                      | All three have a 7-day cycle; no per-drug source.                               | User                   |
| Day 8+ (overdue/missed)  | Pre-next-dose phase holds until a new dose                                                                                                   | Never pretend an injection happened (S-07's no-wrap rule).                      | User                   |
| Meal rule ⚠️ PLACEHOLDER | post-injection: ≥ 20 g protein · mid-cycle: ≥ 20 g · pre-next-dose: all (`nausea_friendly` not required in any phase; the toggle still ANDs) | Only existing properties, no migration; **unreviewed, not dietitian-verified**. | Agent (user-delegated) |
| A1 Nausea toggle         | Composes with the phase (AND)                                                                                                                | Simplest; toggle keeps its current meaning.                                     | Assumption             |
| A2 Protein goal          | Unchanged (weight × 1.2) on every day                                                                                                        | No sourced per-phase target.                                                    | Assumption             |
| A3 Empty result          | Existing empty-state message, no fallback                                                                                                    | Seed has a meal passing every combination; a test guards it.                    | Assumption             |

## Scope

**In scope:**

- `MealPhase` type, `mealPhaseForCycleDay`, phase rule table, `filterMeals` phase parameter
- Unit tests for boundaries, the threshold, composition and the never-empty guard
- Dashboard: phase label, phase-aware filtering, not-medical-advice notice, reworded empty state

**Out of scope:**

- New meal columns, migrations or seed changes
- Per-drug rules, phase-dependent protein goal, empty-result fallback
- Dietitian sourcing of the rule (follow-up)

## Architecture / Approach

Rule as data plus a pure function in `mealplan.ts`, following the S-07 pattern. The dashboard computes `cycle` first (via `todayInWarsaw`), maps `cycle.cycleDay` → `MealPhase`, and passes the phase to `filterMeals`.

## Phases at a Glance

| Phase                             | What it delivers                        | Key risk                                  |
| --------------------------------- | --------------------------------------- | ----------------------------------------- |
| 1. Phase rule and filtering logic | Tested pure mapping and filter          | Off-by-one at phase boundaries            |
| 2. Dashboard wiring and copy      | Phase-aware meal list, label and notice | `cycle` must be computed before filtering |

**Prerequisites:** S-07 done (it is); user approval of the placeholder rule at the plan gate.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- ⚠️ The per-phase meal rule (20 g threshold; `nausea_friendly` deliberately not used, review F4) is an **UNREVIEWED PLACEHOLDER, not dietitian-verified**. A dietitian should review it before it is presented as guidance.
- A1–A3 were chosen by the agent as the simplest safe defaults, not decided by the user.

## Success Criteria (Summary)

- On days 1–2, 3–5 and 6+ the dashboard shows a different, phase-labelled meal list.
- Overdue users never see post-injection meals without a new dose.
- The not-medical-advice notice is visible whenever meals are shown.
