# Weight Trend Chart Implementation Plan

## Overview

Roadmap slice S-41 (MS-01, FR-009): the `/weight` page gets a small line chart of the user's weight entries over time, with the first and last values labelled, two new chart colour tokens themed for light and dark, a visible text alternative carrying the same numbers, and neutral Polish wording kept as constants in the copy catalogue. No migration, no API, no new dependency.

## Current State Analysis

- `/weight` (`src/pages/weight.astro`) loads up to 90 newest entries via `weightHistoryQuery` + `weightHistoryView` (`src/lib/services/weights.ts:34-83`) and shows them only as a list (`src/components/WeightHistory.astro`).
- The lookup destructures only `{ data }` (`src/pages/weight.astro:16`), so a failed read silently shows the empty state — a known lesson violation.
- Chart tokens `--chart-1..5` in `src/styles/global.css` are unthemed shadcn defaults (orange/teal/violet) that do not match the palette; nothing uses them.
- `src/lib/color-scan.repo.test.ts` fails on any palette class, `white`/`black`, hex/oklch literal in a class, `<style>` or `style` attribute in every `.astro`/`.tsx` under `src/`. Token classes such as `stroke-chart-line` / `fill-chart-line` pass (`fill` and `stroke` are scanned prefixes, token names are not palettes).
- `src/lib/copy-scan.repo.test.ts` fails on English words in UI source; copy lives as `as const` objects in `src/lib/errors.ts` (`WEIGHT_LOG_COPY`, `SUMMARY_COPY`) pinned with `toEqual` in `src/lib/errors.test.ts`.
- Formatters exist: `formatWeightKg` (pl-PL decimal + " kg"), `formatDoseDate` (pl-PL long date, UTC), `plPlural` in `src/lib/utils.ts`.
- Dark mode: `Layout.astro` with `colorScheme="system"` toggles `.dark` on `<html>`; tokens are redefined under `.dark`.

## Desired End State

A signed-in user with two or more weight entries sees, on `/weight`, a card titled "Waga w czasie" containing a small SVG line through their entries (x by date, y by kg), round markers on the first and last points, the first value + date labelled on the left and the last value + date on the right, and a caption stating first value, last value and number of entries. With zero or one entry the card shows one neutral sentence instead of a chart. Colours come only from `--chart-line` / `--chart-grid`, defined in both themes. All wording is a pinned constant. Lint, unit tests, `astro check` and build pass, and curl against `npm run dev` shows the expected markup for 0, 1 and several entries.

### Key Discoveries:

- `weightHistoryView` returns newest-first rows capped at `WEIGHT_HISTORY_LIMIT = 90` (`src/lib/services/weights.ts:33,74-83`); the chart reverses them, no new query.
- `weight_entries` has `unique (user_id, entry_date)` (`supabase/migrations/20261012140000_create_weight_entries.sql:15`), so two entries always span at least one day.
- `formatDoseDate` parses ISO dates in UTC (`src/lib/services/doses.ts:48-55`) — use the same date-only arithmetic (UTC) for x positions so no time-zone shift appears.
- The `/summary` page set the "facts only, no weight change column" precedent (roadmap S-40 archive note).

## What We're NOT Doing

- No goal-weight line, no axes with ticks, no tooltips or interactivity, no React island, no chart library.
- No wording that interprets the trend: no difference between first and last, no "spadek"/"wzrost", no advice (Open Roadmap Question 14 stays open).
- No change to `--chart-1..5`, to the weight list, to `/summary`, to the dashboard, or to the 90-entry cap.
- No combined timeline (S-43) — it may reuse the tokens and the geometry module later.
- No PRD change for Open Roadmap Question 16.

## Implementation Approach

Build bottom-up so the colour scan never sees a chart class without its token: first the tokens, the pure geometry/caption module and the copy constants, all unit-tested; then the Astro component and the page wiring, verified with curl. The geometry is a pure function over `{ date, value }` points so S-43 can reuse it.

## Critical Implementation Details

- **User experience spec** — Text in the SVG would scale with the viewBox and become unreadable at phone width, so the first/last labels and the caption are HTML below the SVG, and the SVG carries no text. Use a fixed-aspect `viewBox` (default `preserveAspectRatio`) and `vector-effect="non-scaling-stroke"` on the line so markers stay round and the stroke keeps its width at every size.
- **Debug & observability** — The lookup-error log is deliberate: on failure the page still shows the empty state (unchanged behaviour), but the error code and message are logged. No clinical figure depends on this fallback.

## Phase 1: Tokens, geometry and wording

### Overview

Add the two themed chart tokens, a pure module that turns weight entries into chart geometry and caption parts, and the Polish copy constants — all covered by unit tests, nothing rendered yet.

### Changes Required:

#### 1. Chart colour tokens

**File**: `src/styles/global.css`

**Intent**: Give the chart its own colours in both themes so chart code can use token classes only.

**Contract**: New custom properties `--chart-line` and `--chart-grid` in `:root` and in `.dark`, mapped as `--color-chart-line` / `--color-chart-grid` in `@theme inline` (yields `stroke-chart-line`, `fill-chart-line`, `stroke-chart-grid`). Values in OKLCH in the existing teal/blue family; `--chart-line` must reach at least 3:1 contrast against `--card` in each theme, `--chart-grid` stays subtle (decorative). Record the computed contrast ratios in `decisions.md`. `--chart-1..5` unchanged.

#### 2. Token presence test

**File**: `src/lib/chart-tokens.repo.test.ts` (new)

**Intent**: Prove the roadmap Risk "tokens must exist in both themes" stays true.

**Contract**: Reads `src/styles/global.css`; asserts `--chart-line` and `--chart-grid` are each defined inside the `:root` block and inside the `.dark` block, and that `@theme inline` maps `--color-chart-line: var(--chart-line)` and `--color-chart-grid: var(--chart-grid)`.

#### 3. Trend chart geometry and caption

**File**: `src/lib/services/trend-chart.ts` (new) + `src/lib/services/trend-chart.test.ts` (new)

**Intent**: Compute everything the component needs from a list of dated values, so the component is pure markup and the edge cases are unit-tested.

**Contract**:

- `trendChart(points: { date: string; value: number }[], box: { width: number; height: number; pad: number })` returns `null` for fewer than 2 points; otherwise `{ points: string; first: ChartPoint; last: ChartPoint; count: number }` where `ChartPoint = { x: number; y: number; date: string; value: number }` and `points` is an SVG `<polyline points>` string (`"x,y x,y …"`).
- Input order does not matter: points are sorted by date ascending before layout.
- x is proportional to days since the first date (UTC date-only arithmetic), mapped into `[pad, width - pad]`; first point at `pad`, last at `width - pad`.
- y maps the min value to `height - pad` and the max to `pad` (higher kg drawn higher); when all values are equal, every y is `height / 2`.
- Coordinates are rounded to at most 2 decimals so the markup is stable.
- `weightTrendPoints(entries: WeightHistoryRow[])` (in `src/lib/services/weights.ts`) maps rows to `{ date: entry_date, value: weight_kg }`.
- Tests: 0 and 1 points → `null`; 2 points → first at left pad, last at right pad; newest-first input gives the same result as oldest-first; uneven date gaps place a middle point proportionally; equal values → flat line at mid-height; heavier value has smaller y.

#### 4. Wording constants

**File**: `src/lib/errors.ts` + `src/lib/errors.test.ts`

**Intent**: Keep all chart wording in the copy catalogue, neutral and numbers-only, pinned by a test.

**Contract**: `WEIGHT_CHART_COPY` (`as const`) with exactly:

- `heading: "Waga w czasie"`
- `tooFew: "Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary."`
- `first: "Pierwszy pomiar"`
- `last: "Ostatni pomiar"`
- `count: "Liczba pomiarów na wykresie"`

Plus `weightChartCaption(first: { value; date }, last: { value; date }, count: number): string` returning `"Pierwszy pomiar: 82,5 kg (1 września 2026). Ostatni pomiar: 79 kg (12 października 2026). Liczba pomiarów na wykresie: 12."` for that input — built from the constants with `formatWeightKg` and `formatDoseDate`. `errors.test.ts` pins `WEIGHT_CHART_COPY` with `toEqual` and pins that exact caption string.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the new geometry, caption and token tests: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- `--chart-line` contrast against `--card` is at least 3:1 in light and dark, with the computed ratios recorded in `decisions.md`

**Implementation Note**: After this phase passes automated verification, record the contrast check in `decisions.md` before Phase 2.

---

## Phase 2: Chart card on the weight page

### Overview

Render the chart as a static SVG card on `/weight`, wire it to the existing history data, and log the lookup error.

### Changes Required:

#### 1. Chart component

**File**: `src/components/WeightTrendChart.astro` (new)

**Intent**: Draw the trend from `trendChart` output with token colours only, with the text alternative and the too-few state.

**Contract**:

- Props: `entries: WeightHistoryRow[]`, `truncated: boolean`. Call `trendChart(weightTrendPoints(entries), { width: 320, height: 120, pad: 8 })`.
- Wrapper: `Card` like `WeightHistory.astro`, `<h2>` with `WEIGHT_CHART_COPY.heading`.
- When `trendChart(...)` is `null`: one `<p>` with `WEIGHT_CHART_COPY.tooFew` in the same muted dashed style as the list's empty state; no SVG.
- Otherwise a `<figure>`: `<svg aria-hidden="true" focusable="false" viewBox="0 0 320 120" class="h-auto w-full">` (use `cn()` if classes are merged), two horizontal guide lines at the min and max levels (`stroke-chart-grid`), the polyline (`stroke-chart-line`, `fill-none`, `vector-effect="non-scaling-stroke"`), and circles at first and last (`fill-chart-line`, `r="4"`); below it an HTML row with the first value + date on the left and the last value + date on the right (`formatWeightKg`, `formatDoseDate`, `tabular-nums`); then `<figcaption>` with `weightChartCaption(...)`. When `truncated` is true, add one `<p>` with `WEIGHT_LOG_COPY.truncated` ("Pokazujemy 90 najnowszych pomiarów.") inside the card, so "Pierwszy pomiar" is not read as the user's first entry ever; the same sentence is already pinned in `errors.test.ts`.
- Class merging with `cn()` only; no `style` attributes, no literal colours.

#### 2. Page wiring and lookup error log

**File**: `src/pages/weight.astro`

**Intent**: Show the chart between the log form and the list, and stop swallowing the lookup error.

**Contract**: `<WeightTrendChart entries={view.entries} truncated={view.truncated} />` placed after `<WeightLogForm …>` and before `<WeightHistory …>`. The query destructures `{ data, error: lookupError }` (the page already has a module-level `error` for the banner message, so do not reuse that name); when `lookupError` is set log `lookupError.code` and `lookupError.message` with `console.error("weight history lookup failed", { code, message })` (style of `src/pages/summary.astro:31`), then fall back to `weightHistoryView(null)` exactly as today.

### Success Criteria:

#### Automated Verification:

- Colour scan and copy scan pass for the new component: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Production build passes: `npm run build`
- With `npm run dev` and a local Supabase account: curl of `/weight` with 0 entries shows `Waga w czasie` and the `tooFew` sentence and no `<svg` inside the chart card
- Same with 1 entry: `tooFew` sentence, no chart SVG
- Same with 3 entries on uneven dates: chart SVG present with `aria-hidden="true"`, `stroke-chart-line`, two marker circles, and a figcaption equal to `weightChartCaption` for the oldest and newest entry with count 3

#### Manual Verification:

- Browser, light and dark theme: line, guides and markers visible and distinguishable on the card; labels legible
- Browser at 320–375 px width: no horizontal scroll, markers round, labels do not overlap
- Screen reader: the chart graphic is skipped and the caption is read with the same numbers as the first and last list rows
- Native Polish speaker: heading, `tooFew` sentence and caption read naturally and state numbers only

**Implementation Note**: Browser, screen-reader and native-speaker rows cannot be verified unattended; list each under NEEDS HUMAN CHECK in `decisions.md` with exact steps.

---

## Testing Strategy

### Unit Tests:

- `trend-chart.test.ts`: fewer than 2 points, endpoints at pads, order independence, proportional date spacing, flat values, y direction.
- `errors.test.ts`: `WEIGHT_CHART_COPY` pinned; exact caption string with pl-PL decimals and long dates.
- `chart-tokens.repo.test.ts`: both tokens in `:root`, `.dark` and `@theme inline`.
- Existing repo scans (`color-scan.repo.test.ts`, `copy-scan.repo.test.ts`) cover the new component automatically.

### Integration Tests:

- curl against `npm run dev` with a local Supabase test account at 0, 1 and 3 entries (entries added through `/api/weights`).

### Manual Testing Steps:

1. Sign in with 0 entries, open `/weight`: chart card shows only the "co najmniej dwa pomiary" sentence.
2. Add one entry: same sentence. Add two more on non-consecutive dates: line appears, first/last labels match the oldest/newest list rows.
3. Toggle OS dark mode: chart colours switch with the theme.
4. Narrow the window to 320 px: no horizontal scroll.

## Performance Considerations

At most 90 points, rendered server-side as one polyline; no client JavaScript added.

## Migration Notes

None — no schema or data change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-41, Open Roadmap Question 14)
- Decisions: `context/changes/weight-trend-chart/decisions.md`
- Pattern: `src/components/WeightHistory.astro`, `src/lib/errors.ts:75-86` (`WEIGHT_LOG_COPY`), `src/lib/summary.repo.test.ts`
- Lessons: `context/foundation/lessons.md` (pl-PL decimals, log lookup errors, cn(), NEEDS HUMAN CHECK)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Tokens, geometry and wording

#### Automated

- [x] 1.1 Unit tests pass, including the new geometry, caption and token tests: `npm test` — 205b41a
- [x] 1.2 Lint passes: `npm run lint` — 205b41a
- [x] 1.3 Type check passes: `npx astro check` — 205b41a

#### Manual

- [x] 1.4 `--chart-line` contrast against `--card` is at least 3:1 in light and dark, with the computed ratios recorded in `decisions.md` — 205b41a

### Phase 2: Chart card on the weight page

#### Automated

- [x] 2.1 Colour scan and copy scan pass for the new component: `npm test` — 1ef2c39
- [x] 2.2 Lint passes: `npm run lint` — 1ef2c39
- [x] 2.3 Type check passes: `npx astro check` — 1ef2c39
- [x] 2.4 Production build passes: `npm run build` — 1ef2c39
- [x] 2.5 With `npm run dev` and a local Supabase account: curl of `/weight` with 0 entries shows `Waga w czasie` and the `tooFew` sentence and no `<svg` inside the chart card — 1ef2c39
- [x] 2.6 Same with 1 entry: `tooFew` sentence, no chart SVG — 1ef2c39
- [x] 2.7 Same with 3 entries on uneven dates: chart SVG present with `aria-hidden="true"`, `stroke-chart-line`, two marker circles, and a figcaption equal to `weightChartCaption` for the oldest and newest entry with count 3 — 1ef2c39

#### Manual

- [ ] 2.8 Browser, light and dark theme: line, guides and markers visible and distinguishable on the card; labels legible
- [ ] 2.9 Browser at 320–375 px width: no horizontal scroll, markers round, labels do not overlap
- [ ] 2.10 Screen reader: the chart graphic is skipped and the caption is read with the same numbers as the first and last list rows
- [ ] 2.11 Native Polish speaker: heading, `tooFew` sentence and caption read naturally and state numbers only
