# Meal Plan Dietitian Notice — Plan Brief

> Full plan: `context/changes/meal-plan-dietitian-notice/plan.md`

## What & Why

Roadmap slice S-11 (MS-02, MS-04, FR-006): the dashboard meal plan must say plainly that it is informational only and does not replace a dietitian or doctor, in every state of the plan. The PRD Non-Goals already say this; the app does not.

## Starting Point

The meal plan (`src/pages/dashboard.astro`, `showPlan` block) already ends with an amber "Informational only — not medical advice" notice that says the meals were not reviewed by a dietitian, but it never says the plan does not replace a dietitian or doctor, and it sits below the meal list.

## Desired End State

One amber notice sits at the top of the meal-plan block, above the protein goal, and reads: "Informational only — not medical advice. This meal plan does not replace advice from a dietitian or doctor. Meal suggestions by cycle phase are general and have not been reviewed by a dietitian. Follow your prescriber's and dietitian's guidance." It shows with meals, with an empty list and with nausea on.

## Key Decisions Made

| Decision   | Choice                                          | Why (1 sentence)                                                        |
| ---------- | ----------------------------------------------- | ----------------------------------------------------------------------- |
| Wording    | Extend existing notice with PRD Non-Goal clause | Reuses PRD text, so no medical wording is invented.                     |
| Placement  | One notice at the top of the meal-plan block    | Covers the protein goal and every meal-list state without a second box. |
| Old notice | Removed from below the meal list                | Keeps exactly one meal-plan notice (roadmap risk: clutter).             |
| Tests      | No new automated test                           | Change is template-only and the repo has no page-rendering harness.     |

## Scope

**In scope:** wording and position of the meal-plan notice in `src/pages/dashboard.astro`.

**Out of scope:** cycle-status notice, `/taper` notice, protein target rule/source/cap (S-10, S-12, S-13), a shared notice component.

## Architecture / Approach

Template-only edit: move one `<p role="note">` to the first child of the `showPlan` block and update its text. No logic, data or API change.

## Phases at a Glance

| Phase                                     | What it delivers                        | Key risk                              |
| ----------------------------------------- | --------------------------------------- | ------------------------------------- |
| 1. Meal-plan notice wording and placement | Single, top-placed notice in all states | Visual clutter above the protein goal |

**Prerequisites:** none.
**Estimated effort:** under one session, one phase.

## Open Risks & Assumptions

- Assumes the PRD Non-Goal sentence is acceptable user-facing wording in English.
- Visual fit can only be confirmed in a browser.

## Success Criteria (Summary)

- A user with a meal plan sees the "does not replace advice from a dietitian or doctor" notice above the protein goal.
- The notice is present with meals, with an empty list and with nausea on.
