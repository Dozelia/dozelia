# Nausea next to the dose it followed Implementation Plan

## Overview

Show, on each row of the dashboard dose history, how many days of nausea were saved in the days after that dose (S-39, MS-02, FR-003). The history list reads the `nausea_days` rows saved by S-38. No new table, route or migration.

## Current State Analysis

- `src/components/DoseHistory.astro` renders up to 52 doses (`DOSE_HISTORY_LIMIT`, `src/lib/services/doses.ts`), newest first, with edit/delete forms; props `doses`, `truncated`, `todayIso`.
- `nausea_days (user_id, day_date, created_at)` with owner-only select/insert/delete RLS exists (`supabase/migrations/20261012150000_create_nausea_days.sql`); only `nauseaTodayQuery` / `isNauseaToday` read it (`src/lib/services/nausea.ts`).
- `src/pages/dashboard.astro` loads profile, latest dose, meals, history and today's nausea in one `Promise.all` (lines ~47-58) and renders `<DoseHistory ... />` at line ~368. Cycle day, next-dose-due and meal plan derive from `latestDoseQuery` (the latest dose), not from the history list.
- Lessons applied: `todayInWarsaw` for any "today" (lessons.md); pl-PL display (decimals only; here counts); wording is pinned in `errors.ts` copy constants and covered by the copy and colour scans.

## Desired End State

Every dose row in the history shows one plain line below the drug/date: either "Nudności: N dni po dawce" (N saved nausea days in that dose's window) or "Brak zapisanych nudności po dawce". The dashboard's cycle day, next-dose-due and meal plan are unchanged. Verified by unit tests on the pure window logic, the smoke test and a curl of the rendered dashboard.

### Key Discoveries:

- `DoseHistory.astro` is a pure display component fed by props, so the counts can be computed in a pure function and passed in without touching the dose edit/delete forms.
- Two doses can share a `dose_date` (different drugs). The window end must be defined by the next strictly later date, not by list position, so no id/creation-time tiebreak decides the result.
- `nausea_days` stores only today-or-past dates (S-38 saves only the Warsaw "today"), so future days never appear.

## What We're NOT Doing

- No new table, migration, API route or edit of nausea days for past dates.
- No change to `latestDoseQuery`, `doseHistoryQuery`, the 52 cap, cycle day, next-dose-due or the meal plan.
- No medical interpretation of the counts (no severity, no advice, no link to dose size); plain counts only.
- No change to the nausea checkbox form, `/api/nausea`, or the doctor summary (S-40).
- No S-37 (weight) work; no edits outside the regions listed below.

## Implementation Approach

A pure function `nauseaDaysAfterDose(doses, nauseaDates, todayIso)` in `src/lib/services/nausea.ts` returns a map dose id → count. Window for a dose = dates `d` with `dose_date <= d <= min(day before the next strictly later dose date, dose_date + 6 days, todayIso)`. The last dose has no next dose, so its window is capped by 7 days and today. The cap value `NAUSEA_WINDOW_DAYS = 7` is the roadmap's "short cap" (a display window, not a clinical threshold; recorded in decisions.md). The dashboard runs one extra query after the first `Promise.all`: `nausea_days` with `day_date >= oldest shown dose_date` (one row per saved day since that date), skipped when the history is empty. A failed or possibly truncated lookup shows no nausea line at all rather than "Brak" (never claim "none" on an error or on partial data): the lookup counts as truncated when it returns `NAUSEA_QUERY_MAX_ROWS` (1000, the `max_rows` in `supabase/config.toml`) rows or more.

## Phase 1: Window logic and copy

### Overview

Pure, unit-tested logic and Polish copy; nothing rendered yet.

### Changes Required:

#### 1. Window function and query

**File**: `src/lib/services/nausea.ts`

**Intent**: Add the cap constant, a date-shift helper working on `YYYY-MM-DD` strings in UTC, the counting function, and a query builder for nausea days from a given date.

**Contract**: `export const NAUSEA_WINDOW_DAYS = 7`; `export const NAUSEA_QUERY_MAX_ROWS = 1000`; `nauseaSinceQuery(supabase, fromIso)` selecting `day_date` with `gte` and ordering by `day_date`; `nauseaDaysAfterDose(doses: Pick<Dose,"id"|"dose_date">[], nauseaDates: string[], todayIso: string): Map<string, number>`. A window with end before start (e.g. a dose dated today's future is impossible) yields 0. Two doses on the same date get the same window and count. The function must not assume the input order (the history arrives newest first, nausea dates in any order): it derives each dose's next later date from the set of distinct dose dates.

#### 2. Polish copy

**File**: `src/lib/errors.ts`

**Intent**: Add a `DOSE_NAUSEA_COPY` constant next to `DOSE_HISTORY_COPY` holding the "none" text and a pure formatter for "N dni" using Polish plural rules (1 → "dzień", 2-4 except 12-14 → "dni", otherwise "dni").

**Contract**: `DOSE_NAUSEA_COPY.none = "Brak zapisanych nudności po dawce"`; `nauseaCountLabel(n: number): string` returning `"Nudności: 1 dzień po dawce"` / `"Nudności: 2 dni po dawce"` / `"Nudności: 5 dni po dawce"`. Exported so the copy scan and unit tests pin the wording.

#### 3. Unit tests

**File**: `src/lib/services/nausea.test.ts` (and `src/lib/errors.test.ts` for the label)

**Intent**: Cover the window boundaries and the label plurals.

**Contract**: cases: unsorted doses and nausea dates give the same result as sorted ones; no nausea → 0; nausea on the dose date counts; nausea on the next dose's date does not; 7-day cap (day 7 after is excluded when no next dose); last dose capped by today; two doses on one date share a window; doses with a gap longer than the cap; empty doses; plurals 1, 2, 5, 12, 22.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- None for this phase.

---

## Phase 2: Dashboard and history rendering

### Overview

Wire the lookup into the dashboard and render the line per row.

### Changes Required:

#### 1. Dashboard lookup (shared file with S-37)

**File**: `src/pages/dashboard.astro`

**Intent**: Minimal edits in exactly three regions: (a) the import line for `@/lib/services/nausea` (add `nauseaDaysAfterDose`, `nauseaSinceQuery`); (b) frontmatter, immediately after the `({ doses: doseHistory, ... } = doseHistoryView(historyData))` line, a block that runs `nauseaSinceQuery` for the oldest shown dose date and builds `nauseaCounts` (new `let nauseaCounts: Map<string, number> | null = null` declared next to `let nausea`); (c) the single `<DoseHistory ... />` element, adding a `nauseaCounts={nauseaCounts}` prop. No other region is touched (not the head, the dose card, the nausea form, the weight section or the script).

**Contract**: On query error, or when the returned row count is `>= NAUSEA_QUERY_MAX_ROWS`, `nauseaCounts` stays `null`. The first `Promise.all` is not changed.

#### 2. History row

**File**: `src/components/DoseHistory.astro`

**Intent**: Accept optional `nauseaCounts` prop and render one muted line under the drug/date row when it is not `null`.

**Contract**: line text is `nauseaCountLabel(n)` when `n > 0`, otherwise `DOSE_NAUSEA_COPY.none`; muted token classes only (`text-muted-foreground`), no palette classes (colour scan). The edit/delete forms are untouched.

#### 3. Smoke coverage

**File**: `scripts/smoke.mjs`

**Intent**: After the existing nausea save step, assert the dashboard history shows the label for the dose the smoke account logged, so the lookup is exercised against real data.

**Contract**: right after the step "dashboard shows the nausea checkbox checked" (nausea saved today; the newer dose is 3 days ago, so inside its window), assert the body contains `Nudności: 1 dzień po dawce` and `Brak zapisanych nudności po dawce` (the older dose, whose window ends before the newer dose); the clear step stays after it so the later "unchecked" assertion still holds.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Colour and copy scans pass (part of `npm test`)
- Lint, type check and build pass: `npm run lint`, `npx astro check`, `npm run build`
- Smoke test passes against a local server and Supabase: `npm run smoke`

#### Manual Verification:

- With a dose logged and nausea saved today, `curl` of `/dashboard` (signed-in session) shows the "Nudności: 1 dzień po dawce" line on the latest dose row and "Brak..." on an older one.
- Cycle day, next-dose-due and the meal plan section render identically to before for the same data.
- Browser look of the new line (spacing, dark mode, narrow width) — browser user.

**Implementation Note**: pause for manual confirmation before archiving.

---

## Testing Strategy

### Unit Tests:

- Window boundaries and cap (Phase 1); Polish plural label.

### Integration Tests:

- `npm run smoke` path above. No pgTAP change: no table, policy or constraint is added.

### Manual Testing Steps:

1. Sign in with a dose and a weight, tick nausea today, open `/dashboard`, read the history row.
2. Add an older dose (past date), confirm the older row shows its own count and the newer dose's window ends before its date.

## Performance Considerations

One extra read of one row per saved nausea day since the oldest shown dose (about 365 for weekly doses over a year; the 1000-row API limit is handled as a failed lookup), only after the history is loaded and only when it is non-empty. The 52-dose cap is unchanged.

## Migration Notes

None.

## References

- Roadmap slice: `context/foundation/roadmap.md` S-39
- Similar implementation: `src/lib/services/nausea.ts:12`, `src/components/DoseHistory.astro`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Window logic and copy

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 3347f00
- [x] 1.2 Lint passes: `npm run lint` — 3347f00
- [x] 1.3 Type check passes: `npx astro check` — 3347f00

### Phase 2: Dashboard and history rendering

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 76f5c8d
- [x] 2.2 Colour and copy scans pass (part of `npm test`) — 76f5c8d
- [x] 2.3 Lint, type check and build pass: `npm run lint`, `npx astro check`, `npm run build` — 76f5c8d
- [x] 2.4 Smoke test passes against a local server and Supabase: `npm run smoke` — 76f5c8d

#### Manual

- [x] 2.5 With a dose logged and nausea saved today, `curl` of `/dashboard` (signed-in session) shows the "Nudności: 1 dzień po dawce" line on the latest dose row and "Brak..." on an older one
- [x] 2.6 Cycle day, next-dose-due and the meal plan section render identically to before for the same data (verified by code review, see reviews/impl-review.md)
- [ ] 2.7 Browser look of the new line (spacing, dark mode, narrow width) — browser user
