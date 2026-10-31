# Weight and Timeline in the Round 2 Design Implementation Plan

## Overview

Roadmap slice S-48 (milestone M-12 redesign-round-2, PRD refs MS-03, MS-07). The `/weight` and `/timeline` pages are rebuilt in the round 2 design (`context/design/redesign-round-2/prototype/r2-data.jsx`, `r2-core.jsx` `R2Chart`/`R2Trend`/`R2None`, `r2.css`) as one family: shared page spacing, h2 size, empty states and chart. The chart gets its own axis colour: new `--chart-axis` token in both themes, and `--chart-line` / `--chart-grid` move to the values in `tokens.md`. Wording is frozen and proven by a before/after text capture; the app's number weight field stays.

## Current State Analysis

- Both pages already sit inside `src/layouts/AppShell.astro` (S-46), which owns navigation and the h1 step to 1.75rem from `shell:` (`src/layouts/AppShell.astro:127`). Each page renders its own `<main>` with `max-w-[720px] gap-5 px-4 py-6 md:px-8 md:py-10` (`src/pages/weight.astro:35`, `src/pages/timeline.astro:67`).
- `/weight` stacks `WeightLogForm` → `WeightTrendChart` → `WeightHistory`; success/error alerts from query params sit above (`src/pages/weight.astro:38-51`). A failed lookup is logged and yields an empty view (`src/pages/weight.astro:16-26`).
- `/timeline` shows a dashed failure paragraph when any lookup fails, else the since-note, the chart over the shown window, and `TimelineList` (`src/pages/timeline.astro:70-82`).
- `src/components/WeightTrendChart.astro` draws a `viewBox 0 0 320 120` SVG (`aria-hidden`) with two guide lines, a polyline and two markers, then a first/last row and a `<figcaption>` from `weightChartCaption` (`src/lib/errors.ts:107-115`). Geometry: `trendChart` in `src/lib/services/trend-chart.ts` (min/max scaling, pixel box).
- Empty states are a repeated inline class string (`border-input bg-card text-muted-foreground rounded-lg border border-dashed p-4 text-[15px]`) in the chart, `WeightHistory.astro`, `TimelineList.astro` and `timeline.astro`.
- h2 in all three cards is `text-[15px] font-semibold`; the round 2 type scale says section title 1.25rem / 650 (`tokens.md` Type scale).
- Tokens: `--chart-line` light `oklch(0.46 0.09 215)` / dark `oklch(0.78 0.1 200)`, `--chart-grid` light `oklch(0.9 0.012 200)` / dark `oklch(0.34 0.02 205)` (`src/styles/global.css:40-41, 84-85`), mapped at `:133-134`; no `--chart-axis`. `src/lib/chart-tokens.repo.test.ts` only checks that the two tokens exist and are mapped.
- Copy constants are pinned in `src/lib/errors.test.ts:350` (`WEIGHT_CHART_COPY`) and `:384` (`TIMELINE_COPY`).
- Wording-proof harness to adapt: `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs` (strips `<svg>`, one line per block element; local `BASE_URL` only; deletes each synthetic account). `eslint.config.js:74` lints `context/changes/*/baseline/*.mjs`.

## Desired End State

- `/weight` and `/timeline` use the round 2 page rhythm (max width 920 px; padding 20/16/32 px on a phone, 32 px from 860 px with 48 px bottom; gap 16 px, 24 px from 860 px), h2 at 1.25rem semibold, cards `rounded-xl p-5`, and one shared empty-state component.
- `/weight` from 860 px: form and chart side by side (5 : 7), history full width below; on a phone everything stacks in the same order.
- The chart is 200 px tall, with gridlines and y-axis tick labels (13 px, `--chart-axis`), the line and round markers in `--chart-line`; the first/last values and dates and the figcaption are unchanged text.
- Weight history rows: value bold, date, change line; "Popraw ten pomiar" and "Usuń" as outline buttons with icons opening a muted panel. Timeline: one section per day with a heading rule, each entry with a round icon badge and a bold label.
- `--chart-axis` exists in both themes and `--chart-line` / `--chart-grid` carry the `tokens.md` values; the repo test proves axis ≥ 4.5:1 and line ≥ 3:1 against `--card` in both themes.
- `<main>` and `<body>` text of every captured state is identical before and after.

### Key Discoveries:

- Computed (OKLCH → sRGB → WCAG) for the `tokens.md` values on `--card`: line 6.88:1 light / 9.37:1 dark; axis 7.04:1 / 7.61:1; grid 1.43:1 / 1.56:1 (decorative). All AA requirements hold.
- `--chart-axis` equals `--muted-foreground` in both themes (`global.css:21, 65`), but gets its own name per `tokens.md` ("Add a token only where the design needs a role").
- The capture strips `<svg>` content, so axis tick numbers drawn as SVG `<text>` do not enter the text diff; anything drawn as HTML would.
- The current `viewBox` scaling shrinks text: at a 288 px card the 320-unit viewBox renders 13 px at ~11.7 px, below `--text-caption`.
- `WeightTrendChart` is used only by `weight.astro` and `timeline.astro`; S-49 owns `/summary` and does not use it.

## What We're NOT Doing

- No change to `AppShell.astro`, `src/lib/navigation.ts`, `--sidebar*`, `--elevation`, `--text-caption` or the h1 rule (S-46).
- No wording change: no stat tiles with "Liczba pomiarów na wykresie", no short-date format, no "Historia wpisów wagi" label, no client-side validation messages, no "Zapisano pomiar." inline status, no retry button.
- No text-input weight field; the number field and its server validation stay.
- No x-axis date labels or marker value labels on the chart; no direction word, difference or advice anywhere.
- No React island or JS for the chart or the history toggles; no loading skeletons (pages are server-rendered).
- No change to queries, limits, the 90-entry cap, the timeline window rule, API routes or the database.
- No change to `/summary`, the shared page, print styles or the dashboard.
- Pre-existing wording-rule violations found on these pages are recorded as FOLLOW-UP, not fixed (lessons.md).

## Implementation Approach

Capture "before" text first on untouched source. Then change the tokens and make the repo test check contrast, extend the chart geometry with axis ticks and percentage output, and rebuild the chart. Finally restyle the two pages and their list components into the shared family, capture "after" and diff.

## Critical Implementation Details

- **Capture before editing**: Phase 1 runs before any `src/` edit (`git status --short src/` empty). Local Supabase only (127.0.0.1:54321; never start/stop/reset it; never hosted credentials). Dev/preview on port 4341 only. If `.dev.vars` is missing, create it from `npx supabase status` (SUPABASE_URL, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY) without printing values.
- **Chart drawing**: SVG percentage lengths work on `<line>`, `<circle>` `cx/cy` and `<text>` `x/y`, but not on `polyline`/`path` points — draw the trend as consecutive `<line>` segments, give circles a px radius so markers stay round, and keep the y-axis labels in a separate fixed 46 px SVG column so their font size never scales. Both SVGs `aria-hidden="true" focusable="false"`.
- **Text identity in the timeline**: keep the label's colon inside the bold element (`<b>Dawka:</b> <span>…</span>`); a colon outside it would capture as "Dawka :".

## Phase 1: Baseline capture

### Overview

Record the visible text of every state this slice touches from unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/weight-timeline-r2/baseline/capture.mjs` (new, adapted from `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`)

**Intent**: Reuse the S-46 harness unchanged in mechanics (local-only guard, cookie jar, strip rules, account deletion) with this slice's states.

**Contract**: `BASE_URL=http://localhost:4341 node context/changes/weight-timeline-r2/baseline/capture.mjs <out-dir> [--html]`. States (fresh synthetic account each, deleted via `/api/account/delete`): `weight-empty` (`/weight`), `weight-one` (one entry today), `weight-three` (entries at today−20, today−10, today with 82.5, 81.0, 79.4 — dates in Europe/Warsaw), `weight-success` (`/weight?success=weight_saved`), `weight-error` (`/weight?error=weight_duplicate`), `timeline-empty` (`/timeline`), `timeline-full` (one dose today, the three weights above, nausea toggled on today via `POST /api/nausea`). Outputs `<state>.main.txt` and `<state>.page.txt`; `--html` also saves the HTML.

#### 2. Before capture

**File**: `context/changes/weight-timeline-r2/baseline/before/` (generated)

**Intent**: The reference text for the final diff.

**Contract**: one `.main.txt` and `.page.txt` per state; capture date (Europe/Warsaw) recorded in `decisions.md`.

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time)
- Every synthetic account deleted (harness exits 0)
- `npm run lint` passes (includes the harness)

**Implementation Note**: Commit the harness and the before capture before touching `src/`.

---

## Phase 2: Chart tokens, contrast test and chart

### Overview

Add `--chart-axis`, move the chart values, make the token test prove AA, and rebuild the chart drawing.

### Changes Required:

#### 1. Tokens

**File**: `src/styles/global.css`

**Intent**: Apply the `tokens.md` chart values and add the axis role.

**Contract**: `:root` — `--chart-line: oklch(0.46 0.07 195)`, `--chart-grid: oklch(0.88 0.012 150)`, `--chart-axis: oklch(0.46 0.025 205)`; `.dark` — `--chart-line: oklch(0.8 0.1 190)`, `--chart-grid: oklch(0.36 0.025 205)`, `--chart-axis: oklch(0.75 0.02 205)`; `@theme inline` adds `--color-chart-axis: var(--chart-axis);`. Nothing else in the file changes.

#### 2. Contrast helper

**File**: `src/lib/contrast.ts` (new), `src/lib/contrast.test.ts` (new)

**Intent**: A small pure function so the token test checks real contrast instead of presence.

**Contract**: `parseOklch(value: string): [l, c, h] | null` (accepts `oklch(L C H)` with optional `/ alpha` ignored) and `contrastRatio(a, b): number` (OKLCH → OKLab → linear sRGB clamped → WCAG relative luminance). Tests: white vs black = 21 (±0.01), a colour vs itself = 1, order independence, `parseOklch` rejects a hex value.

#### 3. Chart-token repo test

**File**: `src/lib/chart-tokens.repo.test.ts`

**Intent**: Keep the test meaningful after the value change.

**Contract**: For `--chart-line`, `--chart-grid`, `--chart-axis`: defined in `:root` and `.dark`, mapped as `--color-<name>: var(--<name>);` in `@theme inline`. Contrast against `--card` of the same theme block: `--chart-axis` ≥ 4.5 and `--chart-line` ≥ 3 in both themes. A comment states that `--chart-grid` is decorative (every value is also in text) and has no contrast floor.

#### 4. Chart geometry

**File**: `src/lib/services/trend-chart.ts`, `src/lib/services/trend-chart.test.ts`

**Intent**: Give the chart axis ticks and a percentage layout scaled to those ticks.

**Contract**: New `chartTicks(values: number[]): [number, number, number]` — low = floor(min − 0.5), high = ceil(max + 0.5), span at least 2, span made even by raising high, middle = (low + high) / 2 (prototype `R2Chart` rule). `trendChart` gains an optional y range (`{ min, max }`) so y is placed against the ticks instead of the data min/max, and its result gains `all: ChartPoint[]` (every laid-out point in date order) because the chart draws consecutive `<line>` segments and the current result only exposes the `points` string plus first/last; existing callers and tests keep their behaviour when the option is absent (`all` is additive). The chart component calls it with a 100 × 100 box and pad 0 to get percentages. Tests: ticks for flat values, for a 0.4 kg spread (span 2), for an odd span (raised to even), middle is an integer; y with a range places low at 100 and high at 0; `all` has one entry per input point, sorted by date, with first/last equal to `all[0]` / `all.at(-1)`.

#### 5. Chart component

**File**: `src/components/WeightTrendChart.astro`

**Intent**: Draw the round 2 chart while keeping every visible word and number.

**Contract**: Props unchanged. Card `rounded-xl p-5 shadow-none`, h2 `text-xl font-semibold` with `WEIGHT_CHART_COPY.heading`. Fewer than two points: `EmptyState` with `WEIGHT_CHART_COPY.tooFew` (component created in this phase, see item 6; Phase 3 reuses it). Otherwise a `<figure>`: (a) a 200 px tall grid of a 46 px y-axis SVG (three tick labels from `chartTicks`, `toLocaleString("pl-PL")`, `text-caption`, `fill-chart-axis`, tabular numerals, right-aligned) and a plot SVG (three horizontal gridlines `stroke-chart-grid` 1 px at the ticks; line segments `stroke-chart-line` 2.5 px round caps; circles r 5.5 px for first/last, 3.5 px for others, `fill-card` with `stroke-chart-line` 2.5 px, last filled `fill-chart-line`), both `aria-hidden="true" focusable="false"`; the plot SVG sits in a wrapper with the same 8 px top/bottom inset as the y-axis SVG (so tick labels align with gridlines) and a 6 px left/right inset with `overflow-visible`, because with pad 0 the first and last markers sit at x = 0% / 100% and would otherwise be clipped by half their radius; (b) the existing first/last row, same text, same order, each side styled as a muted tile (`bg-muted border-border rounded-lg border px-3 py-2.5`, value `text-xl font-bold tabular-nums`, date muted); (c) the existing `<figcaption>` with `weightChartCaption`. The truncated note is unchanged.

#### 6. Shared empty state

**File**: `src/components/EmptyState.astro` (new)

**Intent**: One definition of the round 2 empty state (prototype `R2None`), created here because the chart is its first user.

**Contract**: No props, `<slot />` inside `<p>` with `border-input bg-card text-muted-foreground rounded-lg border border-dashed p-4 text-[15px]`. Phase 3 wires it into `WeightHistory`, `TimelineList` and the timeline failure message.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including `contrast.test.ts`, `chart-tokens.repo.test.ts` and the new `trend-chart.test.ts` cases
- Weakening check: temporarily setting light `--chart-axis` to `oklch(0.7 0.02 205)` makes `chart-tokens.repo.test.ts` fail (recorded in `decisions.md`, then reverted)
- `npm run lint` and `npx astro check` pass
- `npm run build` completes

#### Manual Verification:

- Chart at 360 px and at desktop width, light and dark: gridlines visible but quiet, axis labels legible at 13 px, markers round, nothing clipped, no horizontal scroll

**Implementation Note**: After automated verification passes, continue; manual rows go to NEEDS HUMAN CHECK in an unattended run.

---

## Phase 3: Page family and after capture

### Overview

Restyle both pages and their list components into the shared family, then prove the text is unchanged.

### Changes Required:

#### 1. Weight page

**File**: `src/pages/weight.astro`

**Intent**: Round 2 page rhythm and the form/chart split.

**Contract**: `<main>`: `mx-auto grid w-full max-w-[920px] content-start gap-4 px-4 pt-5 pb-8 shell:gap-6 shell:p-8 shell:pb-12`. Order unchanged: h1, alerts, then a grid wrapper (`grid gap-4 items-start shell:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] shell:gap-6`) with `WeightLogForm` and `WeightTrendChart`, then `WeightHistory`. Lookup and logging unchanged.

#### 2. Weight form

**File**: `src/components/WeightLogForm.astro`

**Intent**: Visual alignment only.

**Contract**: Number field, labels, ids, names, `min`/`max`/`step`, `required` and submit unchanged. Gap between fields 16 px (already). No other change unless needed to match card padding.

#### 3. Weight history

**File**: `src/components/WeightHistory.astro`

**Intent**: Round 2 rows (prototype `.hi`) with the same text and the no-JS toggles.

**Contract**: h2 `text-xl font-semibold`; empty state via `EmptyState`. Each `<li>`: `py-3`, `min-h-14`, border-top except first; value `text-lg font-bold tabular-nums`, `<time>` with the long date, change line muted (same text). From 560 px wide the row content and the action group sit side by side; an open `<details>` takes the full width. `<summary>` styled with `cn(buttonVariants({ variant: "outline", size: "sm" }), …)` plus the repo focus classes, a decorative lucide icon (`Pencil` / `Trash2`, `aria-hidden`) before the existing text; `aria-label` unchanged. Expanded content in `bg-muted rounded-lg p-3 mt-1.5 grid gap-3`. The nested edit form and the delete form are unchanged.

#### 4. Timeline page and list

**File**: `src/pages/timeline.astro`, `src/components/TimelineList.astro`

**Intent**: Same page rhythm; day sections with icon badges (prototype `.day`, `.tli`).

**Contract**: `<main>` classes as on `/weight`. Failure message rendered with `EmptyState` (same text). Since-note unchanged. `TimelineList`: h2 `text-xl font-semibold`; empty state via `EmptyState`; each day a `<section aria-labelledby>` with `<h3>` (`text-base font-bold`, `border-b-2 border-border`, `pt-2.5 pb-1`, existing `<time>`), followed by a `<ul>` of entries; each entry a two-column row (36 px round `bg-secondary text-secondary-foreground` badge with a decorative lucide icon — `Syringe` dose, `Scale` weight, `Waves` nausea — and the text). Dose and weight: `<b>{label}:</b>` then the value in muted `tabular-nums`; nausea: `<b>{label}</b>`. Order of entries within a day unchanged.

#### 5. After capture and diff

**File**: `context/changes/weight-timeline-r2/baseline/after/` (generated)

**Intent**: Prove the redesign changed no visible text.

**Contract**: Same harness, same states. Expected: `diff -r before after` over `*.main.txt` and `*.page.txt` is empty. Any difference is a defect to fix before closing the phase. The `--html` capture of `weight-three` and `timeline-full` is checked for: two `aria-hidden` SVGs in the chart, three tick labels, `fill-chart-axis`, three `stroke-chart-grid` lines, and the figcaption.

### Success Criteria:

#### Automated Verification:

- `<main>` and `<body>` text identical before/after for all 7 states (`diff -r` empty)
- Chart HTML in `weight-three` and `timeline-full` contains both `aria-hidden` SVGs, three axis tick labels using `fill-chart-axis`, three `stroke-chart-grid` lines and the unchanged figcaption
- `npm test` passes (colour scan and copy scan cover the new and changed files)
- `npm run lint`, `npx astro check` and `npm run build` pass

#### Manual Verification:

- `/weight` at 360 px and from 860 px, light and dark: form and chart stack on a phone and sit side by side (5 : 7) from 860 px; history rows, outline toggle buttons with icons and the muted open panel match the prototype
- `/timeline` at 360 px and desktop, light and dark: day headings with rule, round icon badges, bold labels; empty and since-note states read as the same family as `/weight`
- Keyboard: the history toggles open and close with Enter/Space and show a visible focus ring
- Screen reader: chart graphics are skipped; the figcaption is read with the same numbers as the first and last list rows

---

## Testing Strategy

### Unit Tests:

- `contrast.test.ts`: reference ratios (21:1, 1:1), symmetry, parse failures.
- `trend-chart.test.ts`: `chartTicks` (flat, small spread, odd span, integer middle); `trendChart` with a y range; existing cases unchanged.
- `chart-tokens.repo.test.ts`: presence, mapping, contrast floors; weakening check recorded.

### Integration Tests:

- Before/after text capture over 7 states against `astro dev` on port 4341 with local Supabase.
- HTML checks on the captured `weight-three` and `timeline-full` pages.

### Manual Testing Steps:

1. Sign in, add three weights over three weeks, open `/weight` at 360 px and at 1280 px in light and dark.
2. Open `/timeline` with a dose, weights and a nausea day; check day sections and badges.
3. Open and close "Popraw ten pomiar" and "Usuń" with the keyboard.
4. With a screen reader, move through the chart card.

## Performance Considerations

None: static server-rendered SVG, no new queries, no client JavaScript.

## Migration Notes

None. No database or API change; token values change in place.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-48, MS-03, MS-07; Open Roadmap Question 14)
- Design: `context/design/redesign-round-2/README.md`, `tokens.md`, `prototype/r2-data.jsx`, `prototype/r2-core.jsx` (`R2Chart`, `R2Trend`, `R2None`), `prototype/r2.css` (`.pg`, `.g2.w57`, `.ch-t`, `.rl`, `.hi`, `.tli`, `.day`); `context/foundation/design-brief-redesign.md`
- Prior chart slice: `context/archive/2026-10-13-weight-trend-chart/` (S-41)
- Wording-proof pattern: `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`
- Lessons: `context/foundation/lessons.md` (pl-PL decimals, wording-frozen slices, cn() for variants, NEEDS HUMAN CHECK)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time) — 356af52
- [x] 1.2 Every synthetic account deleted (harness exits 0) — 356af52
- [x] 1.3 `npm run lint` passes (includes the harness) — 356af52

### Phase 2: Chart tokens, contrast test and chart

#### Automated

- [x] 2.1 `npm test` passes, including `contrast.test.ts`, `chart-tokens.repo.test.ts` and the new `trend-chart.test.ts` cases — 1e022cb
- [x] 2.2 Weakening check: temporarily setting light `--chart-axis` to `oklch(0.7 0.02 205)` makes `chart-tokens.repo.test.ts` fail (recorded in `decisions.md`, then reverted) — 1e022cb
- [x] 2.3 `npm run lint` and `npx astro check` pass — 1e022cb
- [x] 2.4 `npm run build` completes — 1e022cb

#### Manual

- [ ] 2.5 Chart at 360 px and at desktop width, light and dark: gridlines visible but quiet, axis labels legible at 13 px, markers round, nothing clipped, no horizontal scroll

### Phase 3: Page family and after capture

#### Automated

- [x] 3.1 `<main>` and `<body>` text identical before/after for all 7 states (`diff -r` empty) — 375caa2
- [x] 3.2 Chart HTML in `weight-three` and `timeline-full` contains both `aria-hidden` SVGs, three axis tick labels using `fill-chart-axis`, three `stroke-chart-grid` lines and the unchanged figcaption — 375caa2
- [x] 3.3 `npm test` passes (colour scan and copy scan cover the new and changed files) — 375caa2
- [x] 3.4 `npm run lint`, `npx astro check` and `npm run build` pass — 375caa2

#### Manual

- [ ] 3.5 `/weight` at 360 px and from 860 px, light and dark: form and chart stack on a phone and sit side by side (5 : 7) from 860 px; history rows, outline toggle buttons with icons and the muted open panel match the prototype
- [ ] 3.6 `/timeline` at 360 px and desktop, light and dark: day headings with rule, round icon badges, bold labels; empty and since-note states read as the same family as `/weight`
- [ ] 3.7 Keyboard: the history toggles open and close with Enter/Space and show a visible focus ring
- [ ] 3.8 Screen reader: chart graphics are skipped; the figcaption is read with the same numbers as the first and last list rows
