# Therapy-Exit Tapering Schedule — Plan Brief

> Full plan: `context/changes/therapy-exit-tapering-plan/plan.md`

## What & Why

Add a protected `/taper` page where a user picks their current Ozempic dose and sees a suggested, static step-down schedule (PRD FR-010, roadmap S-04). The slice was blocked on the undefined tapering rule; the user delegated the rule, so it ships as a clearly-labelled unverified placeholder behind a prominent "not medical advice" notice.

## Starting Point

The app has profile, dose log and meal plan, all shipped, plus account deletion. The `doses` table stores only drug and date — no dose strength — so the page asks for the strength itself. The pure-service pattern (`src/lib/services/mealplan.ts`) and the protected-route list (`src/middleware.ts`) are the extension points.

## Desired End State

A signed-in user opens `/taper` from the dashboard, reads the notice, selects 2, 1, 0.5 or 0.25 mg, and sees weeks stepping down one level every 4 weeks, then a stop row. Signed-out visitors are redirected to sign-in; invalid input shows no schedule.

## Key Decisions Made

| Decision           | Choice                                             | Why (1 sentence)                                                        | Source                |
| ------------------ | -------------------------------------------------- | ----------------------------------------------------------------------- | --------------------- |
| Tapering rule      | Label ladder 2 → 1 → 0.5 → 0.25 mg, then stop      | Uses the product's own dose levels; no invented intermediate doses      | Plan (user delegated) |
| Step length        | 4 weeks per step                                   | Mirrors the label's 4-week escalation interval; most defensible default | Plan                  |
| Dose input         | User picks strength on the page                    | `doses` has no strength; avoids a schema change and touching S-03       | Plan                  |
| Display            | Relative week ranges, no dates                     | Fully static, no extra input or date math                               | Plan                  |
| Placement          | New protected `/taper` page, linked from dashboard | Keeps the dose/meal screen uncluttered                                  | Plan                  |
| Disclaimer         | Prominent "informational only, not medical advice" | PRD: no automatic dosing; rule is unverified                            | Plan                  |
| Rule code location | One file, `src/lib/services/taper.ts`              | Replacing the placeholder later is a one-file change                    | Plan                  |

## Scope

**In scope:** types, pure schedule service, `/taper` page with notice and GET dose select, `/taper` in `PROTECTED_ROUTES`, dashboard link.

**Out of scope:** schema or dose-log changes, reminders or auto dosing, calendar dates, other drugs, clinical validation, automated tests.

## Architecture / Approach

Server-rendered Astro page reading one query parameter. A pure `parseTaperDose` guards the input and `taperScheduleFor` builds the rows from a ladder constant and a step-length constant. No database, API route, or client JavaScript.

## Phases at a Glance

| Phase                                     | What it delivers                                                        | Key risk                                           |
| ----------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- |
| 1. Tapering logic and types               | `OzempicDoseMg`/`TaperStep` types, `parseTaperDose`, `taperScheduleFor` | Off-by-one in week ranges                          |
| 2. Page, route protection, dashboard link | `/taper` page with notice, protected route, dashboard link              | Notice must clearly mark the rule as a placeholder |

**Prerequisites:** none; S-05 is shipped.
**Estimated effort:** ~1 short session across 2 phases.

## Open Risks & Assumptions

- The rule is an unverified placeholder; a user or clinician must confirm it before it is presented as guidance.
- Only Ozempic is supported, matching the current `Drug` type.
- If dose strength is later stored on `doses`, the page could prefill it — a follow-up, not part of this plan.

## Success Criteria (Summary)

- A signed-in user can see a step-down schedule for each of the four Ozempic dose levels.
- The not-medical-advice notice is always visible, and invalid input never shows an error or a schedule.
- `astro check`, lint and build all pass.
