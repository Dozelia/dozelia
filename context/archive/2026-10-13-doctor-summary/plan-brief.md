# Printable doctor summary — Plan Brief

> Full plan: `context/changes/doctor-summary/plan.md`

## What & Why

A printable `/summary` page collects the user's doses, weight entries and nausea days so they can take them to a doctor. It states facts only and carries the existing "does not replace a doctor" notice. S-40 (MS-03).

## Starting Point

S-36 (weights), S-38 (nausea days) and S-39 (nausea count per dose) are merged and archived. Each has a query and a view helper; the dashboard builds the nausea counts inline.

## Desired End State

Signed-in users open `/summary` from the dashboard, see the notice and three newest-first sections, and print it. Failed lookups say so instead of showing "none". Anonymous visitors go to sign-in. No CSV.

## Key Decisions Made

| Decision        | Choice                                                              | Why                                              |
| --------------- | ------------------------------------------------------------------- | ------------------------------------------------ |
| Format          | Printable page only, CSV not built                                  | User decision recorded in the roadmap            |
| Date order      | Three sections, each newest first                                   | Matches existing lists; no new interleaving rule |
| Limits          | Doses 52, weights 90, nausea days 90, each with a cap notice        | Reuse existing caps; be honest about cut-offs    |
| Weight change   | Not shown                                                           | Trend wording is an open roadmap question        |
| Disclaimer      | Render `MEAL_PLAN_DISCLAIMER` unchanged, pinned by a test           | No new clinical wording; lessons                 |
| Lookup failures | Log code and message; show "could not load" not "none"              | Lessons: log lookup errors                       |
| Nausea counts   | Extract the dashboard logic into a shared `loadNauseaCounts` helper | Second caller; same failure behaviour            |

## Scope

**In scope:** `/summary` page, route protection, dashboard link, helpers, copy, unit and smoke tests.

**Out of scope:** CSV, interpretation or trend, new tables or migrations, editing dashboard beyond one link.

## Architecture / Approach

`summary.astro` fetches the three lists, then the nausea counts for the dose rows via a helper in `nausea.ts`, and renders them with existing formatters and tokens. Print is the browser's: a button calls `window.print()` and print styles hide navigation.

## Phases at a Glance

| Phase                        | What it delivers                                    | Key risk                                    |
| ---------------------------- | --------------------------------------------------- | ------------------------------------------- |
| 1. Data helpers, copy, tests | List query, counts helper, copy, disclaimer pin     | Helper must match the dashboard's behaviour |
| 2. Page, nav link, smoke     | `/summary`, protection, dashboard link, smoke steps | Print layout is only checkable in a browser |

**Prerequisites:** S-36, S-38, S-39 merged (they are).
**Estimated effort:** ~1-2 sessions across 2 phases.

## Open Risks & Assumptions

- `MEAL_PLAN_DISCLAIMER.body` mentions a meal plan; shown unchanged, recorded as a FOLLOW-UP for a clinician/user decision.
- Production migrations for weights and nausea are applied by a human; until then those sections show "could not load".

## Success Criteria (Summary)

- A user sees all their own data and the notice on one printable page; another account's data never appears.
- Tests, lint, type check, build and smoke pass; print layout is confirmed by a human in a browser.
