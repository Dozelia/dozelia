# Weight Trend Chart — Plan Brief

> Full plan: `context/changes/weight-trend-chart/plan.md`

## What & Why

Roadmap slice S-41 (MS-01, FR-009): `/weight` is only a list. A small line chart shows the weight history at a glance. It is the first slice in M-11 to draw a chart, so it also proves two things: chart colour tokens that pass the colour scan, and neutral, numbers-only wording.

## Starting Point

`/weight` loads up to 90 newest entries (`weightHistoryQuery` / `weightHistoryView`) and shows them in `WeightHistory.astro`. The `--chart-1..5` tokens are unused shadcn defaults. The colour scan and copy scan fail the tests on any literal colour or English UI word. The page's lookup ignores its error.

## Desired End State

With two or more entries, a "Waga w czasie" card between the form and the list shows an SVG line (x by date, y by kg), round markers on the first and last points, first and last value + date labelled under it, and a caption with first value, last value and number of entries. With zero or one entry it shows one neutral sentence. Colours come only from new `--chart-line` / `--chart-grid` tokens defined in both themes.

## Key Decisions Made

| Decision         | Choice                                                                            | Why (1 sentence)                                       | Source  |
| ---------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------ | ------- |
| Chart form       | Small line chart, first/last labelled, no goal line, no axes                      | Roadmap Recommended answer                             | Roadmap |
| Wording          | `WEIGHT_CHART_COPY` + `weightChartCaption` in `src/lib/errors.ts`, pinned         | Copy catalogue pattern; Open Question 14 is unanswered | Roadmap |
| What it states   | First value, last value, count only; no difference or direction word              | No wording may interpret the trend                     | Plan    |
| Text alternative | SVG `aria-hidden`; visible `<figcaption>` with the same numbers                   | Works without seeing colour                            | Roadmap |
| 0 or 1 entry     | One sentence, no SVG                                                              | A one-point line is not a trend                        | Plan    |
| Tokens           | New `--chart-line`, `--chart-grid` in `:root` and `.dark`; `chart-1..5` untouched | Own tokens, nothing else changes, S-43 can reuse them  | Roadmap |
| X axis           | Real dates (days since first entry)                                               | Gaps between entries are not misrepresented            | Plan    |
| Data             | The same ≤90 entries as the list                                                  | No new query; numbers match the list                   | Plan    |
| Rendering        | Static SVG in `.astro`, labels as HTML                                            | No interactivity; SVG text would shrink at phone width | Plan    |
| Lookup error     | Log `error.code`/`message`, keep the same fallback                                | Lesson "log the error of every lookup"                 | Lessons |

## Scope

**In scope:** two tokens + presence test; pure `trend-chart.ts` geometry with tests; copy constants + caption with tests; `WeightTrendChart.astro`; wiring and error log in `weight.astro`.

**Out of scope:** goal line, axes, tooltips, chart library, trend interpretation, `chart-1..5`, `/summary`, dashboard, combined timeline (S-43), PRD update.

## Architecture / Approach

`weightHistoryView` rows → `weightTrendPoints` → `trendChart(points, box)` (pure, sorted by date, returns `null` under 2 points or points + first/last + count) → `WeightTrendChart.astro` renders SVG with token classes plus HTML labels and `weightChartCaption`.

## Phases at a Glance

| Phase                            | What it delivers                                                              | Key risk                                       |
| -------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------- |
| 1. Tokens, geometry and wording  | Themed tokens, tested geometry, pinned Polish copy                            | `--chart-line` contrast under 3:1 in one theme |
| 2. Chart card on the weight page | Rendered chart on `/weight`, logged lookup error, curl proof at 0/1/3 entries | Legibility at phone width (browser-only check) |

**Prerequisites:** local Supabase (`npx supabase start`) and a test account for the curl checks.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- Open Roadmap Question 14 (is numbers-only wording acceptable without clinician review) stays open; the wording avoids any interpretation to stay safe.
- Browser, screen-reader and native-speaker checks need a human and go under NEEDS HUMAN CHECK.

## Success Criteria (Summary)

- A user with ≥2 entries sees their weight over time on `/weight`, with first and last values readable without the chart.
- The chart works in light and dark, at phone width, and with 0 or 1 entries.
- Tests pin the tokens, the geometry and every Polish string.
