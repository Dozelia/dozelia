# Printable doctor summary Implementation Plan

## Overview

Add a protected page `/summary` that collects the signed-in user's doses (with the S-39 nausea count per dose), weight entries and saved nausea days in one printable view to take to a doctor. It states facts only, carries the existing "does not replace a doctor" notice, and has no CSV. Roadmap S-40 (MS-03).

## Current State Analysis

- Data already exists and is owner-only through RLS: `doses`, `weight_entries` (S-36), `nausea_days` (S-38). No new table, so no migration and no change to the isolation or cascade tests.
- Reusable queries and views: `doseHistoryQuery`/`doseHistoryView` (`src/lib/services/doses.ts:38-48`), `weightHistoryQuery`/`weightHistoryView` (`src/lib/services/weights.ts:44-80`), `nauseaSinceQuery`, `nauseaDaysAfterDose`, `NAUSEA_QUERY_MAX_ROWS` (`src/lib/services/nausea.ts:28-59`).
- Formatters: `formatDoseDate`, `formatWeightKg`, `nauseaCountLabel`, `DOSE_NAUSEA_COPY` (`src/lib/errors.ts:65-73`).
- Disclaimer constant `MEAL_PLAN_DISCLAIMER` (`src/lib/services/mealplan.ts:16`) is pinned in `mealplan.test.ts` and rendered by the dashboard.
- The dashboard builds nausea counts inline (`src/pages/dashboard.astro:78-97`): it logs a failed lookup and shows no count when failed or when 1000 rows may have been cut off.
- `src/pages/weight.astro` is the page pattern (Layout, back link, `max-w-[720px]` main, tokens only). `PROTECTED_ROUTES` is in `src/middleware.ts:4`. Dashboard nav links are at `dashboard.astro:406-412`.
- A colour scan and an English-copy scan walk every page and component automatically (`src/lib/color-scan.repo.test.ts`, `src/lib/copy-scan.repo.test.ts`).

## Desired End State

A signed-in user opens `/summary` (linked from the dashboard) and sees: the notice, the date it was produced, then three sections newest first: doses (drug, date, nausea count line), weight entries (date, weight), nausea days (dates). Empty sections say so; a failed lookup says it could not be loaded, never "none". The Print button opens the browser print dialog and the printout hides navigation and the button. An anonymous visitor is redirected to sign-in. Verify with unit tests, the smoke test and curl.

### Key Discoveries:

- The S-39 nausea count logic and its failure handling can be reused as is; only its inline use in `dashboard.astro` needs lifting into a helper for a second caller.
- `weightHistoryView` also computes a change column; this page ignores it (trend wording is an open roadmap question).
- `MEAL_PLAN_DISCLAIMER.body` mentions "plan posiłków"; it is rendered unchanged per the instruction and flagged as a FOLLOW-UP.

## What We're NOT Doing

- CSV download (parked by the user's decision).
- Any interpretation, trend, advice or new clinical wording; the weight change column.
- A merged single timeline, date-range filter or per-user settings.
- New tables, migrations, API routes or RLS changes.
- Changing `dashboard.astro` beyond one nav link (its inline nausea block stays; FOLLOW-UP).
- Server-side PDF generation.

## Implementation Approach

Pure, testable pieces go in `src/lib/services/` and `src/lib/errors.ts`; the page only fetches, passes rows to small view helpers and renders. All queries run in one `Promise.all`; the nausea-count lookup depends on the dose rows so it runs after. Every lookup destructures `error` and logs `{ code, message }` (lessons: log lookup errors). The dates come from `todayInWarsaw` (lessons). Decimals use `formatWeightKg` (pl-PL). Colours use tokens only; class merging uses `cn()`.

## Phase 1: Data helpers, copy and tests

### Overview

Everything testable without a browser: a nausea-days list query, a shared nausea-counts loader, a view helper, Polish copy, and the pins for the disclaimer.

### Changes Required:

#### 1. Nausea list query and shared counts loader

**File**: `src/lib/services/nausea.ts`

**Intent**: Add a newest-first query of saved nausea days with a cap, and extract the dashboard's count block into a helper the summary can call, with the same failure and cut-off behaviour.

**Contract**: `NAUSEA_SUMMARY_LIMIT = 90`; `nauseaListQuery(supabase)` selects `day_date`, ordered descending, limit `NAUSEA_SUMMARY_LIMIT + 1`. `nauseaDaysView(rows)` returns `{ days: string[]; truncated: boolean }` (null rows → empty, not truncated). `loadNauseaCounts(supabase, doses, todayIso)` returns `Map<string, number> | null`: null when there are no doses, on a lookup error (logged with code and message), or when the result reaches `NAUSEA_QUERY_MAX_ROWS`. `doses` is newest first (as `doseHistoryView` returns it), so the lookup starts at `doses.at(-1).dose_date` via `nauseaSinceQuery`, exactly as the dashboard block does; counts come from `nauseaDaysAfterDose(doses, dates, todayIso)`.

#### 2. Summary copy

**File**: `src/lib/errors.ts`

**Intent**: One exported `SUMMARY_COPY` constant holding the neutral Polish UI strings (page heading, section headings, generated-on label, print button, empty lines, "could not be loaded" lines, cap notices for nausea days). Existing constants (`DOSE_HISTORY_COPY`, `WEIGHT_LOG_COPY`, `DOSE_NAUSEA_COPY`) are reused where they already fit.

**Contract**: No medical wording; strings pass the English-copy scan.

#### 3. Unit tests

**File**: `src/lib/services/nausea.test.ts`, `src/lib/summary.repo.test.ts` (new)

**Intent**: Test `nauseaDaysView` (empty, null, exactly at cap, over cap) and `loadNauseaCounts` with a stub client (error → null and logged, 1000 rows → null, normal rows → counts, no doses → null without a query). The repo test reads `src/pages/summary.astro` and asserts it renders `MEAL_PLAN_DISCLAIMER.heading` and `.body` from the constant (not literal text), pinning the required notice.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- Deliberately dropping the error log in `loadNauseaCounts` (or the cut-off guard) turns its test red, then restored.

---

## Phase 2: Summary page, navigation and smoke test

### Overview

The page itself, its route protection, the dashboard link and an end-to-end smoke check.

### Changes Required:

#### 1. Protect the route

**File**: `src/middleware.ts`

**Intent**: Add `/summary` to `PROTECTED_ROUTES` so anonymous users go to sign-in.

**Contract**: `PROTECTED_ROUTES` includes `"/summary"`.

#### 2. Summary page

**File**: `src/pages/summary.astro` (new)

**Intent**: Render the notice, the production date, and the three sections from the existing queries, following the `weight.astro` layout. Lookups: `doseHistoryQuery`, `weightHistoryQuery`, `nauseaListQuery` together; then `loadNauseaCounts` for the dose rows. Each query's `error` is logged; a failed section shows its "could not be loaded" line. Dose rows show the drug, date and the existing nausea count/none line only when counts are available. Weight rows show date and `formatWeightKg` only. Truncation notices reuse `DOSE_HISTORY_COPY.truncated` and `WEIGHT_LOG_COPY.truncated` plus the new nausea one. The notice renders `MEAL_PLAN_DISCLAIMER.heading` and `.body`. A Print button (hidden in print) calls `window.print()` from a small `<script>` block that attaches the click listener by element id (no inline `onclick`; same `<script>` pattern as `dashboard.astro:439`); the back link and button carry `print:hidden`. Layout, tokens, focus classes follow `weight.astro`.

**Contract**: `export` nothing; no `prerender` needed (page, not API). Uses `todayInWarsaw(new Date())` for the produced-on date. Colours only from tokens.

#### 3. Dashboard link

**File**: `src/pages/dashboard.astro`

**Intent**: Add one nav link "Podsumowanie dla lekarza" beside the `/weight` link (`:412`), using the same `NAV_LINK` class. This is the only edit to the file.

**Contract**: `<a href="/summary" class:list={NAV_LINK}>`.

#### 4. Smoke test

**File**: `scripts/smoke.mjs`

**Intent**: Add an anonymous redirect step for `/summary` and, two signed-in steps, because the existing flow clears the nausea day (after "dose history shows nausea counts per dose") and deletes the weight entry (after "weight page lists the entry") before it ends: (a) right after "dose history shows nausea counts per dose", before "clear nausea for today": `/summary` returns 200 and contains the disclaimer heading and body, both drugs, the nausea count line (`Nudności: 1 dzień po dawce`) and today's nausea date; (b) right after "weight page lists the entry", before the duplicate-date step: `/summary` contains the weight `82,5`. The weight step already exists in the flow, so none is added.

**Contract**: Same step-tuple shape as the existing steps; the smoke account is deleted at the end as today.

### Success Criteria:

#### Automated Verification:

- Unit and scan tests pass (colour and English-copy scans include the new page): `npm test`
- Lint, type check and build pass: `npm run lint && npx astro check && npm run build`
- Smoke passes against a running server with local Supabase: `npm run smoke`
- Anonymous `/summary` redirects: `curl -s -o /dev/null -w "%{http_code} %{redirect_url}" http://localhost:4321/summary` gives `302` to `/auth/signin`

#### Manual Verification:

- Signed in (curl with the smoke session, or a throwaway local account), `/summary` shows the notice, all three sections with logged data and no weight change column.
- A second account sees none of the first account's rows (curl with two sessions).
- Browser: print preview hides the nav link, back link and button, fits on paper, and stays legible in dark mode and at phone width (NEEDS HUMAN CHECK, browser only).
- Browser: Print button opens the print dialog (NEEDS HUMAN CHECK, browser only).

---

## Testing Strategy

### Unit Tests:

- `nauseaDaysView` boundaries; `loadNauseaCounts` error, cut-off, empty and normal paths.
- Repo test pinning that the page renders the disclaimer constant.

### Integration Tests:

- Smoke: anonymous redirect; signed-in page content with notice, dose, nausea count, weight.

### Manual Testing Steps:

1. Log two doses, a weight entry and a nausea day; open `/summary` and compare with the dashboard and weight page.
2. Open it as a second account; confirm nothing from the first appears.
3. Print preview in a browser.

## Performance Considerations

Four small indexed reads capped at 52, 91, 91 and up to 1000 rows; the count lookup is the same as the dashboard's.

## Migration Notes

None: no schema change. Production still needs the earlier human-applied migrations (`20261012140000`, `20261012150000`) for weight and nausea data to exist; until then those two sections show the "could not be loaded" line.

## References

- Roadmap: `context/foundation/roadmap.md` (S-40)
- Lessons: `context/foundation/lessons.md`
- Nausea reuse: `src/lib/services/nausea.ts:28-59`, `src/pages/dashboard.astro:78-97`
- Page pattern: `src/pages/weight.astro`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Data helpers, copy and tests

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 96bb3e1
- [x] 1.2 Lint passes: `npm run lint` — 96bb3e1
- [x] 1.3 Type check passes: `npx astro check` — 96bb3e1

#### Manual

- [x] 1.4 Deliberately dropping the error log in `loadNauseaCounts` (or the cut-off guard) turns its test red, then restored — 96bb3e1

### Phase 2: Summary page, navigation and smoke test

#### Automated

- [x] 2.1 Unit and scan tests pass (colour and English-copy scans include the new page): `npm test` — 82dea66
- [x] 2.2 Lint, type check and build pass: `npm run lint && npx astro check && npm run build` — 82dea66
- [x] 2.3 Smoke passes against a running server with local Supabase: `npm run smoke` — 82dea66
- [x] 2.4 Anonymous `/summary` redirects to `/auth/signin` with 302

#### Manual

- [x] 2.5 Signed in, `/summary` shows the notice, all three sections with logged data and no weight change column — 82dea66
- [x] 2.6 A second account sees none of the first account's rows — 82dea66
- [ ] 2.7 Browser: print preview hides nav link, back link and button, fits on paper, legible in dark mode and at phone width (NEEDS HUMAN CHECK)
- [ ] 2.8 Browser: Print button opens the print dialog (NEEDS HUMAN CHECK)
