# Nausea next to the dose it followed — Plan Brief

> Full plan: `context/changes/nausea-next-to-dose/plan.md`

## What & Why

Each dose in the dashboard history shows how many nausea days were saved after it, so the user sees the link between a dose and how they felt. S-39 (MS-02, FR-003).

## Starting Point

S-38 stores `nausea_days` (one row per day) and the dashboard reads only today's row. The history list (52 newest doses) shows drug and date with edit/delete forms and knows nothing about nausea.

## Desired End State

Each history row carries a plain line: "Nudności: N dni po dawce" or "Brak zapisanych nudności po dawce". Cycle day, next-dose-due and meal plan are unchanged.

## Key Decisions Made

| Decision          | Choice                                                                                     | Why                                                        | Source |
| ----------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------ |
| Days after a dose | From the dose date until the day before the next later dose, capped at 7 days and at today | Roadmap's recommended "until next dose, short cap"         | Plan   |
| Cap value         | 7 days, a constant                                                                         | A display window, not a clinical rule; fits a weekly cycle | Plan   |
| Same-date doses   | Share one window                                                                           | No id/creation-order tiebreak decides a count              | Plan   |
| Display           | Plain count in Polish with plural rules                                                    | Roadmap: plain counts, no interpretation                   | Plan   |
| Lookup            | One extra query after the history, from the oldest shown dose date                         | Keeps the 52 cap and the first Promise.all untouched       | Plan   |
| Lookup failure    | No line shown (not "Brak")                                                                 | Never claim "none" on an error                             | Plan   |
| dashboard.astro   | Three small regions (import, one block after the history line, one prop)                   | Another worker (S-37) may edit the same file               | Plan   |

## Scope

**In scope:** window function, Polish label, history row line, one dashboard query, unit + smoke tests.

**Out of scope:** new tables/routes/migrations, editing past nausea days, medical interpretation, doctor summary (S-40), weight (S-37).

## Architecture / Approach

Pure `nauseaDaysAfterDose` in `src/lib/services/nausea.ts` maps dose id to count; `dashboard.astro` fetches `nausea_days` since the oldest shown dose and passes counts to `DoseHistory.astro`.

## Phases at a Glance

| Phase                      | What it delivers                           | Key risk                                     |
| -------------------------- | ------------------------------------------ | -------------------------------------------- |
| 1. Window logic and copy   | Tested pure function, label, query builder | Boundary off-by-one at next-dose day and cap |
| 2. Dashboard and rendering | Line per row, smoke assertion              | Merge overlap in dashboard.astro with S-37   |

**Prerequisites:** S-38 merged (it is).
**Estimated effort:** ~1-2 sessions across 2 phases.

## Open Risks & Assumptions

- The 7-day cap is a UI choice taken from the roadmap's "short cap"; no clinician review.
- Browser look is not verifiable unattended.

## Success Criteria (Summary)

- A dose with saved nausea days after it shows the count; others show "Brak".
- Dashboard cycle/next-dose/meal plan unchanged; lint, tests, build and smoke green.
