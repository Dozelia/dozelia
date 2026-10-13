# CSV export of the summary data Implementation Plan

## Overview

Roadmap slice S-42 (MS-03): a signed-in user can download their doses, weight entries and nausea days as one CSV file from `/summary`. The file has one row per event with a kind column and opens correctly in Polish-locale spreadsheets (semicolon separator, UTF-8 with byte-order mark). A failed lookup produces no file.

## Current State Analysis

- `/summary` (`src/pages/summary.astro`) reads three capped, newest-first lists through `doseHistoryQuery` (52 rows), `weightHistoryQuery` (90) and `nauseaListQuery` (90), each fetching one row over the cap to detect truncation. It logs failed lookups and says "could not load" per section.
- All three tables are owner-only through RLS; the queries run through the user's SSR client (`createClient` in `src/lib/supabase.ts`) and do not filter by `user_id` themselves. pgTAP already proves isolation (`supabase/tests/`).
- No file-download route exists. API routes (`src/pages/api/weights.ts:6-40`) export `prerender = false`, return a redirect when Supabase is unconfigured or the user is missing, and log `{ code, message }` on database errors.
- `src/middleware.ts:4` protects `/summary*` pages by redirect; `/api/*` routes check `context.locals.user` themselves.
- Error banners come from `errorMessage(code)` in `src/lib/errors.ts:117` read from `?error=` (pattern: `src/pages/weight.astro:22`).
- Supabase `max_rows = 1000` (`supabase/config.toml:18`); one response never holds more than that.

## Desired End State

`/summary` shows a "Pobierz CSV" link next to "Drukuj". Clicking it downloads `dozelia-podsumowanie-<Warsaw date>.csv` containing every dose, weight entry and nausea day the user has (not the page's caps), oldest first, one row per event. Anonymous requests go to sign-in. If any of the three lookups fails, no file is sent: the user lands on `/summary` with a Polish error banner and the error is logged.

Example file for a user with one dose, one weight entry and one nausea day (shown with `\r\n` line ends, preceded by the BOM `\uFEFF`):

```
rodzaj;data;lek;waga_kg
dawka;2026-10-06;Mounjaro;
waga;2026-10-06;;82,5
nudności;2026-10-07;;
```

### Key Discoveries:

- Summary queries and their ordering: `src/lib/services/doses.ts:33-40`, `src/lib/services/weights.ts:37-43`, `src/lib/services/nausea.ts:64-70`.
- `weight_kg numeric(4,1)` with CHECK 30–300 (`supabase/migrations/20261012140000_create_weight_entries.sql:13`): a dot value such as `31.5` is read as a date (31 May) by Polish Excel, so the file uses a comma decimal.
- `nausea_days` primary key is `(user_id, day_date)` — no `id` column; `day_date` alone is a unique, stable order per user.
- `DRUG_LABELS` in `src/lib/drugs.ts:5` gives the drug names shown everywhere else.
- Smoke `request()` (`scripts/smoke.mjs:27-40`) decodes the body with `response.text()`, which strips a leading BOM, so the BOM is pinned by the unit test, not by smoke.

## What We're NOT Doing

- No change to `/summary`'s caps, sections or disclaimer; no change to dashboard.
- No nausea-days-after-dose counts, weight change, trend or any derived or interpreted figure in the file (raw events only).
- No per-kind files, no XLSX/PDF, no date-range filter.
- No new tables, migrations or RLS changes.
- No PRD edit (Open Roadmap Question 16 stays with the user; recorded as FOLLOW-UP).
- No share link (S-44) and no combined timeline view (S-43).

## Implementation Approach

A pure builder turns three row lists into the CSV string and is unit-tested in isolation. A small paging helper reads each table fully in 1000-row pages and reports either all rows or the first error. A new GET API route ties them together with the existing auth/error pattern, and `/summary` gets a link plus the error banner. Smoke covers the signed-in and anonymous route.

## Critical Implementation Details

- **Paging termination**: stop only on a page that returns zero rows, not on a "short" page — the server's `max_rows` could be lower than the requested page size, and stopping on a short page would then silently cut the file. Bound the loop (e.g. 100 pages) and treat hitting the bound as a failed lookup, never as a complete file. Each paged query needs a total, unique order so pages do not overlap or skip: doses `dose_date, created_at, id`; weights `entry_date, id`; nausea `day_date`.
- **All-or-nothing**: run the three reads, and if any returns an error, send no CSV — redirect to `/summary?error=export_failed` after logging `{ code, message }` per failed lookup.

## Phase 1: CSV builder, paging helper and copy

### Overview

Pure, unit-tested logic and the Polish strings; no route yet.

### Changes Required:

#### 1. Export service

**File**: `src/lib/services/summary-export.ts` (new)

**Intent**: Build the CSV text from dose, weight and nausea rows, and read a table fully through a page fetcher, so the route stays thin and the format is pinned by tests.

**Contract**:

- `buildSummaryCsv(doses: Pick<Dose, "dose_date" | "drug">[], weights: Pick<WeightEntry,"entry_date"|"weight_kg">[], nauseaDays: string[]): string` — returns `"\uFEFF"` + header + rows, `;` separator, `\r\n` after every line (header included), fields quoted per RFC 4180 only when they contain `;`, `"`, `\r` or `\n`.
- Columns: `rodzaj;data;lek;waga_kg` (from `SUMMARY_CSV_COPY`). Dose row: kind `dawka`, `dose_date`, `DRUG_LABELS[drug]`, empty weight. Weight row: kind `waga`, `entry_date`, empty drug, weight via `formatCsvWeightKg`. Nausea row: kind `nudności`, `day_date`, empty drug and weight.
- Order: date ascending; on the same date dose rows, then weight, then nausea; same-date doses keep the input order (the query orders them by `created_at, id`). The builder sorts stably, so input order does not matter across kinds.
- `formatCsvWeightKg(kg: number): string` — `kg.toFixed(1)` with `.` replaced by `,` (e.g. `82.5 → "82,5"`, `82 → "82,0"`); no `Intl`, no grouping.
- `summaryCsvFileName(todayIso: string): string` → `dozelia-podsumowanie-<todayIso>.csv`.
- `fetchAllRows<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>, pageSize = 1000, maxPages = 100): Promise<{ rows: T[]; error: null } | { rows: null; error: { code?: string; message: string } }>` — loops until an empty page; returns the first error; exceeding `maxPages` returns an error (`code: "export_too_large"`).
- Page queries: `exportDosesPage(supabase, from, to)`, `exportWeightsPage(supabase, from, to)`, `exportNauseaPage(supabase, from, to)` using `.range(from, to)` and the orders listed in Critical Implementation Details (ascending).

#### 2. Unit tests

**File**: `src/lib/services/summary-export.test.ts` (new)

**Intent**: Pin the file format and the paging rules.

**Contract**: covers BOM first, exact header line, `;` separator, CRLF, chronological order across kinds and same-date tie order, comma weight with one decimal, drug labels, empty input → BOM + header only, RFC 4180 quoting of a field containing `;`/`"`; `fetchAllRows` returns all rows across several pages including a short middle page (lower `max_rows`), stops on an empty page, returns the error from a failing page, and fails when `maxPages` is exceeded.

#### 3. Polish copy

**File**: `src/lib/errors.ts`

**Intent**: Keep every user-visible string in the copy catalogue.

**Contract**: `SUMMARY_COPY.download = "Pobierz CSV"`; new `SUMMARY_CSV_COPY = { header: ["rodzaj","data","lek","waga_kg"], dose: "dawka", weight: "waga", nausea: "nudności" } as const`; `ERROR_MESSAGES.export_failed = "Nie udało się przygotować pliku CSV. Spróbuj ponownie."`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- A native speaker confirms the new Polish strings (header, kind values, "Pobierz CSV", `export_failed` message)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Download route, summary link and smoke

### Overview

Wire the service into a protected GET route and expose it on `/summary`.

### Changes Required:

#### 1. Download route

**File**: `src/pages/api/summary/export.ts` (new)

**Intent**: Return the signed-in user's full data as a CSV download, or no file at all.

**Contract**: `export const prerender = false`; `export const GET: APIRoute`. Supabase client null → redirect `/summary?error=service_unavailable`; no `locals.user` → redirect `/auth/signin`. Reads the three tables with `fetchAllRows` in parallel through the user's SSR client (RLS keeps it owner-only). Wrap the reads in try/catch so a thrown (network) error is treated as a failed lookup. Any error → `console.error("summary export <kind> lookup failed", { code, message })` and redirect `/summary?error=export_failed`. Success → `200` with `Content-Type: text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="<summaryCsvFileName(todayInWarsaw(new Date()))>"`, `Cache-Control: no-store`, body from `buildSummaryCsv`.

#### 2. Summary page link and error banner

**File**: `src/pages/summary.astro`

**Intent**: Let the user start the download from the summary and see why it failed.

**Contract**: next to the Print button, an `<a href="/api/summary/export">` styled with `buttonVariants({ variant: "outline", size: "touch" })` merged through `cn()` with `print:hidden` (lessons: merge variant classes through `cn()`), text `SUMMARY_COPY.download`. Above the content, render `errorMessage(Astro.url.searchParams.get("error"))` in a destructive `Alert` as `src/pages/weight.astro` does. Token colours only (colour scan). Disclaimer markup unchanged (`src/lib/summary.repo.test.ts` stays green).

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Prove the route end to end against a running server.

**Contract**: extend `request()` to also return `contentType` and `contentDisposition` headers. Add three steps, placed where the data exists (the existing smoke deletes doses and clears nausea before its weight steps, so one combined step cannot see all three kinds):

- Anonymous `GET /api/summary/export` → `302` to `/auth/signin` (any point before sign-in, or after sign-out if one exists; otherwise with an empty cookie jar at the start).
- Signed-in export A, directly after the existing step "summary lists doses, nausea count and nausea day" and before "clear nausea for today": `200`, `contentType` starts with `text/csv`, `contentDisposition` contains `attachment` and `.csv`, body includes `rodzaj;data;lek;waga_kg`, `dawka;`, `Mounjaro`, `Ozempic` and `nudności;<warsawDateDaysAgo(0)>`.
- Signed-in export B, directly after the existing step "summary lists the weight entry" and before "duplicate weight date is refused": `200`, body includes `waga;<warsawDateDaysAgo(1)>;;82,5`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Smoke passes against the preview with local Supabase: `npm run smoke`
- Database tests still pass: `npm run test:db`
- Anonymous `curl -s -o /dev/null -w '%{http_code} %{redirect_url}' http://localhost:4321/api/summary/export` prints `302` to `/auth/signin`

#### Manual Verification:

- Signed-in `curl` with a session cookie: response starts with bytes `EF BB BF`, lines end in CRLF, and all seeded rows appear in date order
- With the `nausea_days` table unreachable (e.g. local table renamed), the route redirects to `/summary?error=export_failed`, the banner shows and the log has the error code; no CSV is returned
- The downloaded file opens in a Polish-locale spreadsheet (Excel or LibreOffice, pl-PL) with four columns, correct "ś" in `nudności`, dates as dates and weight as a number
- The "Pobierz CSV" link is visible on `/summary` in light and dark mode and at phone width, and is hidden in print preview

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `buildSummaryCsv`: BOM, header, separator, CRLF, order and ties, weight format, empty data, quoting.
- `fetchAllRows`: multiple pages, short middle page, empty-page stop, error propagation, page bound.

### Integration Tests:

- Smoke: anonymous redirect; signed-in headers and rows for dose, nausea day and weight.
- pgTAP RLS isolation (unchanged) keeps proving another account's rows cannot be read.

### Manual Testing Steps:

1. Sign in, add a dose, a weight (82,5) and a nausea day, open `/summary`, click "Pobierz CSV".
2. Open the file in a pl-PL spreadsheet; check columns, diacritics, date and number cells.
3. Break one lookup locally and confirm the banner and no download.

## Performance Considerations

Three to six small range queries per download (one extra empty page per table). Weekly doses and daily entries stay far under 1000 rows per table for years, so one data page plus one empty page is the common case.

## Migration Notes

None — no schema change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-42)
- Prior slice: `context/archive/2026-10-13-doctor-summary/`
- Lessons: `context/foundation/lessons.md` (todayInWarsaw, log lookup errors, cn() merging, NEEDS HUMAN CHECK)
- Decisions: `context/changes/summary-csv-export/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: CSV builder, paging helper and copy

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 7688dcc
- [x] 1.2 Lint passes: `npm run lint` — 7688dcc
- [x] 1.3 Type check passes: `npx astro check` — 7688dcc

#### Manual

- [ ] 1.4 A native speaker confirms the new Polish strings (header, kind values, "Pobierz CSV", `export_failed` message)

### Phase 2: Download route, summary link and smoke

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 580bf7d
- [x] 2.2 Lint passes: `npm run lint` — 580bf7d
- [x] 2.3 Type check passes: `npx astro check` — 580bf7d
- [x] 2.4 Build passes: `npm run build` — 580bf7d
- [x] 2.5 Smoke passes against the preview with local Supabase: `npm run smoke` — 580bf7d
- [x] 2.6 Database tests still pass: `npm run test:db` — 580bf7d
- [x] 2.7 Anonymous `curl` of `/api/summary/export` prints `302` to `/auth/signin` — 580bf7d

#### Manual

- [x] 2.8 Signed-in `curl` with a session cookie: response starts with bytes `EF BB BF`, lines end in CRLF, and all seeded rows appear in date order — 580bf7d
- [ ] 2.9 With the `nausea_days` table unreachable, the route redirects to `/summary?error=export_failed`, the banner shows and the log has the error code; no CSV is returned
- [ ] 2.10 The downloaded file opens in a Polish-locale spreadsheet with four columns, correct "ś", dates as dates and weight as a number
- [ ] 2.11 The "Pobierz CSV" link is visible on `/summary` in light and dark mode and at phone width, and is hidden in print preview
