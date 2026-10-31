# Weight and Timeline in the Round 2 Design — Plan Brief

> Full plan: `context/changes/weight-timeline-r2/plan.md`
> Decisions log: `context/changes/weight-timeline-r2/decisions.md`

## What & Why

Roadmap slice S-48 (MS-03, MS-07): the user can read the weight and timeline screens in the round 2 design, as one family with shared spacing, headings and empty states, and a chart with its own axis colour. The milestone applies the approved redesign without touching any Polish string or medical notice.

## Starting Point

Both pages already sit in the S-46 shell. Each has its own narrow `<main>` (720 px), small 15 px h2s, a repeated inline empty-state class, and a small `viewBox`-scaled SVG chart with a first/last row and a figcaption. `--chart-line` / `--chart-grid` carry S-41 values; `--chart-axis` does not exist; the token test only checks presence.

## Desired End State

`/weight` and `/timeline` share the round 2 page rhythm (920 px, 16/32 px padding, 16/24 px gaps), 1.25rem h2s and one `EmptyState` component. `/weight` puts form and chart side by side from 860 px. The chart is 200 px tall with 13 px y-axis labels in `--chart-axis`, gridlines and round markers. History rows and timeline day sections follow the prototype. Every visible word is byte-identical to before.

## Key Decisions Made

| Decision        | Choice                                                                          | Why (1 sentence)                                                  | Source  |
| --------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------- |
| Weight field    | Keep the app's number field                                                     | Roadmap Unknown Recommended answer and orchestrator decision      | Roadmap |
| Chart numbers   | Keep first/last row + figcaption text, restyled as tiles; no count tile         | Wording frozen; prototype tiles add lines and a short-date format | Plan    |
| Chart content   | Gridlines, y ticks (low/mid/high), line, markers; no x dates or value labels    | The HTML row already carries them; no new date format             | Plan    |
| Chart drawing   | 46 px y-axis SVG + percentage-coordinate plot SVG, fixed 200 px height          | Labels stay 13 px at every width; no JS                           | Plan    |
| Token test      | Add OKLCH contrast helper; assert axis ≥ 4.5:1, line ≥ 3:1 on card, both themes | Presence alone would pass with any value                          | Plan    |
| History toggles | Keep `<details>`, restyled as outline buttons with icons                        | Works without JS; same names and text                             | Plan    |
| Empty state     | New shared `EmptyState.astro`                                                   | One definition for the family; S-49 can reuse                     | Plan    |
| Failed lookups  | Unchanged (weight → empty states; timeline → existing failure text)             | Roadmap Risk and README decision 4                                | Roadmap |

## Scope

**In scope:**

- `--chart-axis` (both themes), `--chart-line` / `--chart-grid` to `tokens.md` values, `@theme inline` mapping
- `src/lib/contrast.ts` + tests; meaningful `chart-tokens.repo.test.ts`
- `chartTicks` and y-range option in `trend-chart.ts`; rebuilt `WeightTrendChart.astro`
- Restyle of `weight.astro`, `timeline.astro`, `WeightHistory.astro`, `TimelineList.astro`, light touch on `WeightLogForm.astro`; new `EmptyState.astro`
- Before/after text capture over 7 states

**Out of scope:**

- Shell, navigation and S-46 tokens; `/summary`, shared page, print, dashboard
- Any wording change, client validation, inline save status, retry buttons, skeletons
- Queries, limits, API routes, database

## Architecture / Approach

Static server-rendered Astro, no new client code. Pure geometry (`trend-chart.ts`) returns percentages and ticks; the chart component draws two `aria-hidden` SVGs and keeps the HTML first/last row and figcaption as the text alternative. Tokens are validated by computing WCAG contrast from the OKLCH values in `global.css`.

## Phases at a Glance

| Phase                                    | What it delivers                                       | Key risk                                              |
| ---------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| 1. Baseline capture                      | Harness + "before" text for 7 states                   | Must run before any `src/` edit; local Supabase only  |
| 2. Chart tokens, contrast test and chart | New/changed tokens, AA-proving test, round 2 chart     | SVG percentage drawing (no `path` with %)             |
| 3. Page family and after capture         | Restyled pages and lists, empty `diff -r` before/after | Markup changes that alter captured text (e.g. colons) |

**Prerequisites:** S-46 merged (done); local Supabase running at 127.0.0.1:54321; dev server on port 4341 with `.dev.vars` from local keys.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- The prototype's browser review was not recorded (README); fidelity remains a human check.
- Failure states need a database fault and are verified by code reading, not by capture.

## Success Criteria (Summary)

- Both screens read as one round 2 family on a phone and desktop, light and dark.
- The chart has its own axis colour, and the token test fails if the axis or line loses AA.
- Before/after text capture is identical for every state.
