# Combined Timeline — Plan Brief

> Full plan: `context/changes/combined-timeline/plan.md`

## What & Why

Roadmap slice S-43 (MS-02, FR-007): doses, weight entries and nausea days are today shown only as separate lists. One date-ordered view lets the user see what they saved on which day, side by side, without the app claiming any cause.

## Starting Point

`/summary` already reads the three capped lists in parallel (52 doses, 90 weights, 90 nausea days). S-41 added `WeightTrendChart.astro` with its own `--chart-line` / `--chart-grid` tokens. Doses store only drug and date, no strength.

## Desired End State

A new protected page `/timeline` ("Oś czasu"), linked from the dashboard, shows the S-41 weight chart and below it a list of days, newest first. Each day lists "Dawka: <drug>", "Waga: <kg>" and "Dzień z nudnościami" as saved. A cut-off list never makes older days look complete, and a failed lookup shows one "could not load" sentence.

## Key Decisions Made

| Decision       | Choice                                                                         | Why (1 sentence)                                            | Source       |
| -------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------ |
| Dose detail    | Dose events only (drug + date), no strength field                              | Doses store no strength; an increase cannot be shown        | Roadmap      |
| Form           | Day-grouped list with the S-41 chart above it                                  | Reuses the proven chart tokens and component                | Roadmap      |
| Placement      | New `/timeline` page + one dashboard nav link                                  | S-42 edits `summary.astro`; dashboard logic stays untouched | Orchestrator |
| Cut-off lists  | Keep only days newer than the oldest shown date of every cut-off list; note it | Older days would otherwise silently miss one kind           | Plan         |
| Lookup failure | Log each error; show one failed sentence, no chart, no list                    | A timeline missing one kind would look complete             | Lessons      |
| Wording        | Facts only; no nausea-per-dose count, no direction word, no advice             | Roadmap risk; Open Question 14 still open                   | Roadmap      |
| Copy location  | `TIMELINE_COPY` + `timelineSinceNote` as a separate block at end of errors.ts  | Copy catalogue pattern; avoids overlapping S-42's edits     | Orchestrator |
| Speed          | Three existing reads in parallel, no extra sequential read                     | Less work than `/summary`                                   | Plan         |

## Scope

**In scope:** `buildTimeline` pure service + tests; copy constants + tests; `TimelineList.astro`; `/timeline` page; `/timeline` in `PROTECTED_ROUTES`; dashboard nav link; two smoke steps.

**Out of scope:** dose strength, dose-increase wording, nausea-per-dose counts, chart markers, new tokens, changes to `summary.astro`, cycle, meal plan, `WeightTrendChart.astro`; migrations, API routes, pagination.

## Architecture / Approach

Three existing reads (`Promise.all`) → `doseHistoryView` / `weightHistoryView` / `nauseaDaysView` → `buildTimeline` (pure: day groups newest first + `since` cut) → page renders the note, `WeightTrendChart` (weights newer than `since`, `truncated={false}`) and `TimelineList`.

## Phases at a Glance

| Phase                         | What it delivers                                          | Key risk                                              |
| ----------------------------- | --------------------------------------------------------- | ----------------------------------------------------- |
| 1. Timeline merge and wording | Tested merge with cut-off rule, pinned Polish copy        | Cut-off rule wrong for a dose date split by the cap   |
| 2. Timeline page              | Page, route protection, nav link, smoke steps, curl proof | Merge conflict with S-42 in `errors.ts` / `smoke.mjs` |

**Prerequisites:** S-41 merged (done); local Supabase and a throwaway account for curl checks.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- S-42 edits `errors.ts` (and possibly `errors.test.ts` / `smoke.mjs`) in parallel; appended separate blocks keep conflicts trivial.
- With a cut-off, the chart's too-few sentence may show although older weights exist; accepted as an edge case.
- Wording and visual checks need a native speaker / browser user (NEEDS HUMAN CHECK).

## Success Criteria (Summary)

- A signed-in user sees doses, weights and nausea days per day on one page, newest first, with the weight chart above.
- No wording implies a cause, a dose change or advice; a partial or failed read never looks complete.
- Dashboard cycle day, next-dose-due and meal plan are unchanged; tests, lint, type check, build and smoke pass.
