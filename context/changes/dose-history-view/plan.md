# Dose History View Implementation Plan

## Overview

Roadmap slice S-29 (MS-01, FR-003): the dashboard shows the signed-in user's saved doses as a list, newest first, with the drug and date of each. The cycle day, next-dose-due and the meal plan keep coming from the latest dose exactly as today. This is the read-only base that S-30 (edit any dose) and S-31 (delete any dose) build on.

## Current State Analysis

- The dashboard loads only the latest dose via `latestDoseQuery` (`src/lib/services/doses.ts:18-26`: order `dose_date desc, created_at desc`, `limit(1)`) inside the `Promise.all` at `src/pages/dashboard.astro:41-49`. Cycle status, meal phase, the edit form and the delete button all read that single `dose`.
- Doses are protected by the owner-only `doses_select_own` policy (`supabase/migrations/20260928202417_create_doses_and_meals.sql:11`), proven by `supabase/tests/database/rls_isolation.test.sql`. No query in the app filters by `user_id`; RLS does it.
- Copy lives in `src/lib/errors.ts` (`DOSE_EDIT_COPY` at `:37-40`, pinned in `src/lib/errors.test.ts:204-207`). The repo-wide English-copy scan (`src/lib/copy-scan.repo.test.ts:15-21`) already covers `src/lib/errors.ts` and every `src/components/**/*.astro`; the colour scan (`src/lib/color-scan.repo.test.ts`) covers every `.astro`/`.tsx` under `src/`.
- `DRUG_LABELS` (`src/lib/drugs.ts:5`) gives the display name of each drug. `Dose` (`src/types.ts:13`) is `{ id, drug, dose_date }`.
- There is no `src/lib/services/doses.test.ts` yet.
- `scripts/smoke.mjs:75` only asserts the signed-in dashboard returns 200; a smoke account never logs a dose.

## Desired End State

On `/dashboard`, a "history" card lists up to the newest 52 of the user's doses, newest first (same ordering as the latest-dose query, so its first row is always the dose the cycle card shows). Each row shows the drug label and the full Polish date. With no doses the card shows an empty-state line; with more than 52 a muted note says only the newest 52 are shown. All wording comes from `DOSE_HISTORY_COPY`, pinned by a unit test and covered by the English-copy scan. Verify with `npm test`, `npm run lint`, `npx astro check`, `npm run build`, `npm run smoke`, and a preview + curl run with two accounts.

### Key Discoveries:

- `src/lib/services/doses.ts:17` — the one place that defines "latest"; the history query must use the identical ordering so row 1 and the cycle card agree.
- `src/pages/dashboard.astro:85-92` — existing `formatDate` uses `timeZone: "UTC"` on a `YYYY-MM-DD` date to avoid an off-by-one; the history formatter must do the same.
- `src/lib/copy-scan.repo.test.ts:15-21` — new `.astro` components are scanned automatically; no scope change needed.
- lessons.md "Use todayInWarsaw for every calendar today" — not needed here (no "today" in this slice); do not introduce `new Date()` for anything but parsing the stored date.

## What We're NOT Doing

- No edit or delete controls on history rows (S-30, S-31).
- No "show more" / pagination; the cap is 52 rows with an overflow note.
- No change to `latestDoseQuery`, the cycle card, next-dose-due or the meal plan inputs.
- No migration, no new RLS policy, no new pgTAP test (select isolation is already proven).
- No cycle day or other derived value per history row.
- No React island.

## Implementation Approach

Add a sibling query `doseHistoryQuery` next to `latestDoseQuery` with the same ordering and a limit of cap + 1, plus two small pure helpers (cap/overflow split and date formatting) that can be unit-tested without Supabase. Add the copy constant to the catalogue. Then render a static `DoseHistory.astro` card from the dashboard, fed by a fourth query in the existing `Promise.all`, and extend the smoke test with the empty-state check a fresh account can prove.

## Phase 1: History query, helpers and copy

### Overview

Everything the component needs, tested in isolation: the query, the cap logic, the date format and the Polish wording.

### Changes Required:

#### 1. History query and helpers

**File**: `src/lib/services/doses.ts`

**Intent**: Add the history read and the pure logic around it, keeping "newest first" defined identically to "latest".

**Contract**:

- `export const DOSE_HISTORY_LIMIT = 52`.
- `doseHistoryQuery(supabase)` — selects `id, dose_date, drug` from `doses`, ordered `dose_date desc` then `created_at desc`, `limit(DOSE_HISTORY_LIMIT + 1)`. Returns the builder like `latestDoseQuery`. Put a comment on both queries naming the other, because the ordering is duplicated by design and the "row 1 = cycle-card dose" guarantee depends on them staying identical.
- `doseHistoryView(rows: Dose[] | null): { doses: Dose[]; truncated: boolean }` — `null` → `{ doses: [], truncated: false }`; keeps the first `DOSE_HISTORY_LIMIT` rows in the given order; `truncated` is true only when more than `DOSE_HISTORY_LIMIT` rows were passed.
- `formatDoseDate(iso: string): string` — `toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })` of the `YYYY-MM-DD` date (e.g. `"2026-10-05"` → `"5 października 2026"`).

#### 2. Unit tests for the helpers

**File**: `src/lib/services/doses.test.ts` (new)

**Intent**: Pin the cap, the overflow flag, the order preservation and the date format.

**Contract**: cases — `null` → empty, not truncated; 0, 1, 52 rows → all kept, not truncated; 53 rows → first 52 kept in order, truncated; `formatDoseDate("2026-10-05")` → `"5 października 2026"`; `formatDoseDate("2026-01-01")` → `"1 stycznia 2026"` (no UTC/local day shift).

#### 3. Polish wording

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: Add the history copy to the existing catalogue and pin it, so a later edit cannot silently change or anglicise it.

**Contract**: `export const DOSE_HISTORY_COPY = { heading: "Historia dawek", empty: "Nie masz jeszcze zapisanych dawek.", truncated: "Pokazujemy 52 najnowsze dawki." } as const;` — the `truncated` text states the cap in words matching `DOSE_HISTORY_LIMIT`; the test pins the whole object with `toEqual` next to the `DOSE_EDIT_COPY` assertion and asserts the number in `truncated` equals `DOSE_HISTORY_LIMIT`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the new `doses.test.ts` cases and the pinned `DOSE_HISTORY_COPY`: `npm test`
- English-copy and colour scans stay green: `npm test` (`copy-scan.repo.test.ts`, `color-scan.repo.test.ts`)
- Lint passes: `npm run lint` (run `npx astro sync` first in a fresh worktree)
- Type check passes: `npx astro check`

#### Manual Verification:

- A native Polish speaker confirms the three `DOSE_HISTORY_COPY` strings read naturally

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: History card on the dashboard

### Overview

Render the list on the dashboard without touching anything that reads the latest dose, and prove it end to end.

### Changes Required:

#### 1. History component

**File**: `src/components/DoseHistory.astro` (new)

**Intent**: A static card listing the doses it is given, newest first, with an empty state and an overflow note.

**Contract**: props `{ doses: Dose[]; truncated: boolean }`. Renders a `Card` (from `@/components/ui/card`) with an `h2` of `DOSE_HISTORY_COPY.heading`; when `doses` is empty a dashed empty-state paragraph styled like the dashboard's existing empty states with `DOSE_HISTORY_COPY.empty`; otherwise an `<ol>` with one `<li>` per dose showing `DRUG_LABELS[dose.drug]` and `formatDoseDate(dose.dose_date)` in a `<time datetime={dose.dose_date}>`; when `truncated`, a muted note with `DOSE_HISTORY_COPY.truncated`. Colours only from tokens; merged classes only via `cn()` (lessons.md).

#### 2. Dashboard wiring

**File**: `src/pages/dashboard.astro`

**Intent**: Load the history alongside the existing reads and show the card in the left column, leaving every latest-dose consumer unchanged.

**Contract**: add `doseHistoryQuery(supabase)` as a fourth entry in the existing `Promise.all`; pass its `data` through `doseHistoryView` (a query error leaves the empty list, like the other reads on this page). `latestDoseQuery`, `dose`, `cycle`, `mealPhase`, the edit form and the delete form keep their current inputs. Render `<DoseHistory>` in the second left-column block (`dashboard.astro:362`), after the next-dose form and before the nav links, so it shows in both the "no dose" and the "plan" layouts.

#### 3. Smoke step

**File**: `scripts/smoke.mjs`

**Intent**: Prove on every CI run that the history renders for a signed-in user with no doses.

**Contract**: extend the "dashboard renders for signed-in user" step with `bodyIncludes: "Nie masz jeszcze zapisanych dawek."` (the fresh smoke account has no doses).

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including both repo-wide scans covering the new component: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Production build succeeds: `npm run build`
- Smoke passes against the preview with local Supabase, including the empty-history step: `npm run smoke`

#### Manual Verification:

- With three doses logged out of date order (e.g. Ozempic 2026-09-21, Wegovy 2026-10-05, Mounjaro 2026-09-28), `curl` of `/dashboard` shows the rows in order Wegovy 5 października 2026, Mounjaro 28 września 2026, Ozempic 21 września 2026, and the cycle card still shows Wegovy with the same "Dzień N" as before the change
- A second account's dashboard shows only its own doses (none of the first account's rows)
- With 53 doses logged, the dashboard shows 52 rows and the "Pokazujemy 52 najnowsze dawki." note; with 52 it shows no note
- In a browser at phone width and desktop width, the history card sits in the left column under the next-dose form, rows are readable in light and dark mode, and the layout does not scroll horizontally

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `doseHistoryView`: null, empty, exactly at the cap, one over the cap, order preserved.
- `formatDoseDate`: Polish month names in the genitive, year present, no day shift on the 1st of a month.
- `DOSE_HISTORY_COPY` pinned; its number matches `DOSE_HISTORY_LIMIT`.
- Existing repo-wide copy and colour scans pick up `DoseHistory.astro` automatically.

### Integration Tests:

- Smoke: signed-in fresh account sees the empty-history text.
- Ordering and isolation of the underlying query rely on the same ordering as `latestDoseQuery` and the existing `doses_select_own` pgTAP proof; checked end to end by the manual curl rows.

### Manual Testing Steps:

1. `npx supabase start`, `npm run build && npm run preview` with local Supabase env.
2. Create two throwaway accounts (admin API), sign in as the first, POST three doses out of order to `/api/doses`, `curl /dashboard` and read the row order and the cycle card.
3. Sign in as the second account, `curl /dashboard`, confirm none of the first account's rows appear and the empty state shows.
4. Insert 53 doses for one account (SQL on local Supabase, 53 distinct `dose_date` values on one drug — the duplicate trigger refuses a repeated drug+date — with `user_id` set to that account), `curl /dashboard`, count `<li>` rows in the history list and look for the note.
5. Delete both accounts via `/api/account/delete`.

## Performance Considerations

One extra read per dashboard request, bounded to 53 rows of three columns, run in parallel with the existing reads. The ordering columns match the latest-dose query.

## Migration Notes

None — no schema change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-29)
- PRD: `context/foundation/prd.md` (FR-003; M-8 MS-01 in the roadmap)
- Latest-dose query: `src/lib/services/doses.ts:17-26`
- Dashboard reads and layout: `src/pages/dashboard.astro:41-59`, `:362-378`
- Similar copy pattern: `src/lib/errors.ts:37-40`, `src/lib/errors.test.ts:204-207`
- Prior change: `context/archive/2026-10-12-dose-edit/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: History query, helpers and copy

#### Automated

- [x] 1.1 Unit tests pass, including the new `doses.test.ts` cases and the pinned `DOSE_HISTORY_COPY`: `npm test` — 09102ad
- [x] 1.2 English-copy and colour scans stay green: `npm test` (`copy-scan.repo.test.ts`, `color-scan.repo.test.ts`) — 09102ad
- [x] 1.3 Lint passes: `npm run lint` (run `npx astro sync` first in a fresh worktree) — 09102ad
- [x] 1.4 Type check passes: `npx astro check` — 09102ad

#### Manual

- [ ] 1.5 A native Polish speaker confirms the three `DOSE_HISTORY_COPY` strings read naturally

### Phase 2: History card on the dashboard

#### Automated

- [x] 2.1 Unit tests pass, including both repo-wide scans covering the new component: `npm test` — 377d780
- [x] 2.2 Lint passes: `npm run lint` — 377d780
- [x] 2.3 Type check passes: `npx astro check` — 377d780
- [x] 2.4 Production build succeeds: `npm run build` — 377d780
- [x] 2.5 Smoke passes against the preview with local Supabase, including the empty-history step: `npm run smoke` — 377d780

#### Manual

- [x] 2.6 With three doses logged out of date order (e.g. Ozempic 2026-09-21, Wegovy 2026-10-05, Mounjaro 2026-09-28), `curl` of `/dashboard` shows the rows in order Wegovy 5 października 2026, Mounjaro 28 września 2026, Ozempic 21 września 2026, and the cycle card still shows Wegovy with the same "Dzień N" as before the change — 377d780
- [x] 2.7 A second account's dashboard shows only its own doses (none of the first account's rows) — 377d780
- [x] 2.8 With 53 doses logged, the dashboard shows 52 rows and the "Pokazujemy 52 najnowsze dawki." note; with 52 it shows no note — 377d780
- [ ] 2.9 In a browser at phone width and desktop width, the history card sits in the left column under the next-dose form, rows are readable in light and dark mode, and the layout does not scroll horizontally
