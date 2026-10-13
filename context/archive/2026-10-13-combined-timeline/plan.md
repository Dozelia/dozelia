# Combined Timeline Implementation Plan

## Overview

Roadmap slice S-43 (MS-02, FR-007): a new protected page `/timeline` shows the user's doses, weight entries and nausea days together, grouped by day and ordered by date, with the S-41 weight chart above the list. It states facts only (what was saved on which day) — no dose strength, no "dose increase", no link between nausea and a dose, no advice. No migration, no API route, no new dependency; cycle day, next-dose-due and the meal plan are not touched.

## Current State Analysis

- The three kinds are shown only as separate lists: doses on `/dashboard` and `/summary`, weight on `/weight` and `/summary`, nausea days only on `/summary` (`src/pages/summary.astro:35-57`).
- Reusable reads, all newest first with one extra row to detect a cut-off: `doseHistoryQuery` / `doseHistoryView` (cap 52, `src/lib/services/doses.ts:30-46`), `weightHistoryQuery` / `weightHistoryView` (cap 90, `src/lib/services/weights.ts:34-84`), `nauseaListQuery` / `nauseaDaysView` (cap 90, `src/lib/services/nausea.ts:62-78`).
- `/summary` runs the three reads with `Promise.all` and logs each failure with `logLookup` (`src/pages/summary.astro:28-57`); it adds one sequential read (`loadNauseaCounts`) that the timeline does not need.
- S-41 chart: `src/components/WeightTrendChart.astro` takes `entries: WeightHistoryRow[]` and `truncated: boolean`, draws with `stroke-chart-line` / `fill-chart-line` / `stroke-chart-grid` only, and carries its own heading, too-few sentence and figcaption.
- Doses store `drug` and `dose_date` only (`src/types.ts:13`) — no strength.
- Protected routes are a prefix list in `src/middleware.ts:4`; the dashboard nav block is `src/pages/dashboard.astro:405-417`.
- Copy lives as `as const` objects in `src/lib/errors.ts`, pinned in `src/lib/errors.test.ts`; `src/lib/copy-scan.repo.test.ts` and `src/lib/color-scan.repo.test.ts` walk every page/component and fail on English words or non-token colours.
- `scripts/smoke.mjs` already checks `/summary` for an anonymous redirect and a signed-in render (lines 81, 161-172).

## Desired End State

A signed-in user opens "Oś czasu" from the dashboard and sees, on `/timeline`: a back link, the heading, the S-41 "Waga w czasie" chart card, and a card listing days newest first. Each day shows its date and, in this order, every dose ("Dawka: Ozempic"), the weight ("Waga: 82,5 kg") and, if saved, "Dzień z nudnościami". When any source list was cut off, only days strictly newer than the oldest shown date of every cut-off list appear, and a note "Pokazujemy wpisy od <date>." sits under the heading. With no entries at all the list card shows one empty sentence. If any lookup fails, each error is logged and the page shows one "could not load" sentence instead of the chart and the list. Anonymous visitors are redirected to sign-in. Tests, lint, `astro check`, build and the smoke test pass.

### Key Discoveries:

- `weight_entries` and `nausea_days` are unique per user and date; doses are not (two drugs on one date are allowed), so a dose cap can split a date — the strict "newer than" cut handles that.
- `formatDoseDate` (`src/lib/services/doses.ts:48`) formats ISO dates in UTC; `formatWeightKg` (`src/lib/services/weights.ts:90`) already uses pl-PL decimals (lessons: pl-PL display).
- `WeightTrendChart`'s `truncated` prop prints "Pokazujemy 90 najnowszych pomiarów." — wrong for a list cut by another kind's cap, so the timeline passes `false` and shows its own note above the chart.

## What We're NOT Doing

- No dose-strength field, no dose-increase wording, no migration.
- No nausea-per-dose counts or any wording that links a nausea day to a dose; no weight differences or direction words.
- No changes to `src/pages/summary.astro` (S-42 in flight), `src/lib/services/cycle.ts`, `src/lib/services/mealplan.ts`, or the dashboard's data logic — the dashboard only gains one nav link.
- No chart markers for doses or nausea, no new chart tokens, no change to `WeightTrendChart.astro` or `trend-chart.ts`.
- No new query, index, API route, pagination or date-range filter.
- No PRD or disclaimer wording change.

## Implementation Approach

A pure `buildTimeline` service merges the three already-capped views into day groups and computes the cut-off date; the copy goes into its own block in the copy catalogue. The page reuses the three existing reads in parallel, the S-41 chart component (fed the weight entries inside the shown range), and a new list component. Phase 1 is pure logic and wording with unit tests; Phase 2 wires the page, route protection, nav link and smoke step, and proves it with curl.

## Phase 1: Timeline merge and wording

### Overview

Testable pure logic that turns the three views into day groups, plus pinned Polish copy.

### Changes Required:

#### 1. Timeline merge service

**File**: `src/lib/services/timeline.ts` (new), `src/lib/services/timeline.test.ts` (new)

**Intent**: Merge doses, weight entries and nausea days into one newest-first list of days, and drop days that may be incomplete because a source list was cut off.

**Contract**: `buildTimeline(input: { doses: Pick<Dose, "id" | "drug" | "dose_date">[]; dosesTruncated: boolean; weights: WeightHistoryRow[]; weightsTruncated: boolean; nauseaDays: string[]; nauseaTruncated: boolean }): { days: TimelineDay[]; since: string | null }` with `TimelineDay = { date: string; doses: { id: string; drug: Drug }[]; weightKg: number | null; nausea: boolean }`. Inputs are newest first as the views return them. `since` = the latest of the oldest shown dates of the truncated lists (null when none is truncated, or a truncated list is empty); when `since` is set, only dates `> since` are kept. Days sorted by date descending; doses inside a day keep input order. Export `TimelineDay`; the type belongs in this module (not `src/types.ts`) because only the timeline uses it.

Tests: empty input → no days, `since` null; one day with all three kinds in the right order; two doses on one date; days newest first across kinds; no truncation → nothing dropped; one truncated list → its oldest date and older days dropped from every kind; two truncated lists → the later cut wins; dose cap splitting a date → that date dropped.

#### 2. Wording constants

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: Give the page all its Polish strings as constants, appended as a separate block at the end of each file so S-42's parallel edits to the same files do not overlap.

**Contract**: `TIMELINE_COPY = { heading: "Oś czasu", back: "Wróć do panelu", listHeading: "Wpisy dzień po dniu", empty: "Nie masz jeszcze żadnych wpisów.", failed: "Nie udało się wczytać osi czasu.", dose: "Dawka", weight: "Waga", nausea: "Dzień z nudnościami" } as const` and `timelineSinceNote(dateIso: string): string` → `Pokazujemy wpisy od ${formatDoseDate(dateIso)}.` A new `describe("timeline copy")` at the end of `errors.test.ts` pins the object with `toEqual` and `timelineSinceNote("2026-09-23")` → `"Pokazujemy wpisy od 23 września 2026."`.

### Success Criteria:

#### Automated Verification:

- Timeline and copy unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Copy and colour scans stay green (part of `npm test`)

#### Manual Verification:

- A native Polish speaker confirms the strings read naturally and state facts only

**Implementation Note**: After automated verification passes, continue to Phase 2; the manual row goes under NEEDS HUMAN CHECK in `decisions.md`.

---

## Phase 2: Timeline page

### Overview

The `/timeline` page, its list component, route protection, dashboard link and smoke coverage.

### Changes Required:

#### 1. Timeline list component

**File**: `src/components/TimelineList.astro` (new)

**Intent**: Render the day groups as a card, matching the `/summary` card and list styling.

**Contract**: Props `{ days: TimelineDay[] }`. A `Card` with an `h2` of `TIMELINE_COPY.listHeading`; empty → the dashed empty paragraph with `TIMELINE_COPY.empty`; otherwise an `<ol>` of days, each with an `h3` holding `<time datetime={date}>{formatDoseDate(date)}</time>` and a `<ul>` of items: `${TIMELINE_COPY.dose}: ${DRUG_LABELS[drug]}` per dose, `${TIMELINE_COPY.weight}: ${formatWeightKg(kg)}`, `TIMELINE_COPY.nausea`. Token colour classes only.

#### 2. Timeline page

**File**: `src/pages/timeline.astro` (new)

**Intent**: Load the three views in parallel, build the timeline, render chart and list; a failed lookup is logged and never shown as an incomplete timeline.

**Contract**: Same frame as `/summary` (Layout `colorScheme="system"`, back link to `/dashboard`, `h1` `TIMELINE_COPY.heading`). Reads `doseHistoryQuery`, `weightHistoryQuery`, `nauseaListQuery` with `Promise.all`, each error logged with code and message (`/summary` `logLookup` style; log text without English UI words, e.g. built from `Astro.url.pathname`, as `weight.astro` does). No Supabase client or no user also counts as failed. Any failure → one dashed paragraph `TIMELINE_COPY.failed`, no chart, no list. Otherwise: `timelineSinceNote(oldest shown day)` under the heading when `since` is set and days exist; `<WeightTrendChart entries={weights with entry_date > since} truncated={false} />`; `<TimelineList days={...} />`.

#### 3. Route protection and navigation

**File**: `src/middleware.ts`, `src/pages/dashboard.astro`

**Intent**: Require sign-in for `/timeline` and link it from the dashboard nav.

**Contract**: Add `"/timeline"` to `PROTECTED_ROUTES`. In the dashboard nav block, add `<a href="/timeline" class:list={NAV_LINK}>{TIMELINE_COPY.heading}</a>` after the summary link; no other dashboard change.

#### 4. Smoke coverage

**File**: `scripts/smoke.mjs`

**Intent**: Prove the redirect and the signed-in render after dependency upgrades.

**Contract**: An anonymous step `/timeline` → 302 to `/auth/signin` next to the summary one; a signed-in step right after "summary lists doses…" expecting 200, `Oś czasu`, `Dawka: Mounjaro`, `Dzień z nudnościami` and `datetime="${warsawDateDaysAgo(0)}"`. A second signed-in step right after "summary lists the weight entry" (the weight is only logged later in the script) expecting 200 and `Waga: 82,5 kg`, so the weight line and chart wiring are covered.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Dashboard diff is only the nav link and import, and cycle/meal-plan/summary code is unchanged: `git diff $(git merge-base master HEAD) -- src/lib/services/cycle.ts src/lib/services/mealplan.ts src/pages/summary.astro` is empty, and `git diff $(git merge-base master HEAD) -- src/pages/dashboard.astro` shows only the `TIMELINE_COPY` import and the one nav link
- Smoke test passes against a running server: `npm run smoke`

#### Manual Verification:

- curl as a signed-in test user with doses, weights and a nausea day shows the chart, day groups newest first and the right item order
- curl as a new user shows the empty sentence and the chart's too-few sentence
- `/timeline` response time measured with curl stays within `/summary`'s for the same account
- Dashboard cycle day, next-dose-due and meal plan text is identical before and after the change for the same account
- Browser: page legible in light and dark theme and at 320–375 px width with no horizontal scroll
- Screen reader: day headings and items read in order; chart skipped, figcaption read

**Implementation Note**: Verify curl-able rows with a local Supabase and a throwaway account; browser and screen-reader rows go under NEEDS HUMAN CHECK in `decisions.md`.

---

## Testing Strategy

### Unit Tests:

- `buildTimeline`: grouping, ordering, same-date doses, every truncation combination, empty input.
- `TIMELINE_COPY` and `timelineSinceNote` pinned.

### Integration Tests:

- Smoke steps for the anonymous redirect and the signed-in render.

### Manual Testing Steps:

1. Sign in a throwaway account, save two doses on different dates, three weights and a nausea day; open `/timeline` with curl and check the markup.
2. Compare `curl -w '%{time_total}'` for `/timeline` and `/summary`.
3. Save the dashboard HTML before and after the change and diff the cycle-day, next-dose and meal-plan sections.

## Performance Considerations

Three indexed reads in parallel, each capped (≤53/91/91 rows), and an in-memory merge — less work than `/summary`, which adds a sequential nausea-count read.

## Migration Notes

None.

## References

- Roadmap: `context/foundation/roadmap.md` (S-43)
- S-41 chart: `context/archive/2026-10-13-weight-trend-chart/plan.md`, `src/components/WeightTrendChart.astro`
- Pattern: `src/pages/summary.astro:28-57`
- Decisions: `context/changes/combined-timeline/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Timeline merge and wording

#### Automated

- [x] 1.1 Timeline and copy unit tests pass: `npm test` — d32bb99
- [x] 1.2 Lint passes: `npm run lint` — d32bb99
- [x] 1.3 Copy and colour scans stay green (part of `npm test`) — d32bb99

#### Manual

- [ ] 1.4 A native Polish speaker confirms the strings read naturally and state facts only

### Phase 2: Timeline page

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — f41cdcb
- [x] 2.2 Lint passes: `npm run lint` — f41cdcb
- [x] 2.3 Type check passes: `npx astro check` — f41cdcb
- [x] 2.4 Build passes: `npm run build` — f41cdcb
- [x] 2.5 Dashboard diff is only the nav link and import, and cycle/meal-plan/summary code is unchanged: `git diff $(git merge-base master HEAD) -- src/lib/services/cycle.ts src/lib/services/mealplan.ts src/pages/summary.astro` is empty, and the dashboard diff shows only the `TIMELINE_COPY` import and the one nav link — f41cdcb
- [x] 2.6 Smoke test passes against a running server: `npm run smoke` — f41cdcb

#### Manual

- [x] 2.7 curl as a signed-in test user with doses, weights and a nausea day shows the chart, day groups newest first and the right item order — f41cdcb
- [x] 2.8 curl as a new user shows the empty sentence and the chart's too-few sentence — f41cdcb
- [x] 2.9 `/timeline` response time measured with curl stays within `/summary`'s for the same account — f41cdcb
- [ ] 2.10 Dashboard cycle day, next-dose-due and meal plan text is identical before and after the change for the same account
- [ ] 2.11 Browser: page legible in light and dark theme and at 320–375 px width with no horizontal scroll
- [ ] 2.12 Screen reader: day headings and items read in order; chart skipped, figcaption read
