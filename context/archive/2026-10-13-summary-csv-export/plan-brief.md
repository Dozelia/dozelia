# CSV export of the summary data — Plan Brief

> Full plan: `context/changes/summary-csv-export/plan.md`

## What & Why

A signed-in user can download their doses, weight entries and nausea days as one CSV file from `/summary`, so a doctor can paste the data into their own sheet or system. Roadmap S-42 (MS-03).

## Starting Point

`/summary` (S-40) reads capped, newest-first lists of the three kinds through owner-only RLS and is print-only. There is no download route.

## Desired End State

A "Pobierz CSV" link on `/summary` downloads `dozelia-podsumowanie-<Warsaw date>.csv` with every event the user has, oldest first, one row per event. It opens with correct columns and Polish letters in a pl-PL spreadsheet. Anonymous users go to sign-in; a failed lookup gives an error banner and no file.

## Key Decisions Made

| Decision       | Choice                                                               | Why                                                            | Source  |
| -------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- | ------- |
| File shape     | One file, one row per event, `rodzaj` (kind) column                  | A doctor pastes it into one sheet                              | Roadmap |
| Separator/enc. | `;`, UTF-8 with BOM, CRLF, RFC 4180 quoting                          | Polish Excel's list separator; BOM makes it read "ś" correctly | Plan    |
| Weight format  | Fixed one decimal with comma (`82,5`), no Intl                       | Stable; a dot value like `31.5` becomes a date in Polish Excel | Plan    |
| Dates          | ISO `YYYY-MM-DD`; file name date from `todayInWarsaw`                | Machine format spreadsheets read as dates; lessons             | Plan    |
| Row limit      | All rows, paged by 1000 until an empty page, bounded                 | A capped file would look complete but not be                   | Plan    |
| Order          | Date ascending; same day dose, weight, nausea                        | Readable top to bottom; no interpretation                      | Plan    |
| Columns        | `rodzaj;data;lek;waga_kg`, Polish kind values, drug labels           | Polish-only app and reader; raw events only, no derived counts | Plan    |
| Failure        | No file; log code and message; `/summary?error=export_failed` banner | Roadmap risk; lessons: log lookup errors                       | Roadmap |
| Route          | `GET /api/summary/export`, own auth check, user's SSR client (RLS)   | Matches existing API route pattern                             | Plan    |

## Scope

**In scope:** export service + unit tests, Polish copy, download route, link and error banner on `/summary`, smoke steps.

**Out of scope:** derived figures (nausea counts, weight change), per-kind files, XLSX/PDF, date filters, schema changes, PRD edit, share link, timeline.

## Architecture / Approach

`summary-export.ts` holds a pure `buildSummaryCsv`, a `formatCsvWeightKg`, a `fetchAllRows` paging helper and three ordered range queries. `api/summary/export.ts` runs the three paged reads in parallel through the user's client and returns the CSV with attachment headers, or redirects with an error.

## Phases at a Glance

| Phase                                  | What it delivers                           | Key risk                                          |
| -------------------------------------- | ------------------------------------------ | ------------------------------------------------- |
| 1. CSV builder, paging helper and copy | Format and paging pinned by unit tests     | Paging stopping early on a lower server row limit |
| 2. Download route, summary link, smoke | Working protected download from `/summary` | Spreadsheet opening is only checkable by a human  |

**Prerequisites:** S-40 merged (it is). No migration.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- Polish strings need a native-speaker read; spreadsheet opening needs a human with a pl-PL spreadsheet.
- The PRD has no FR for CSV export (Open Roadmap Question 16); the M-11 description is the source of record.
- Production migrations for weights and nausea are a human step; until applied, the export fails with the banner rather than sending a partial file.

## Success Criteria (Summary)

- A signed-in user downloads a file with all and only their own events, which opens correctly in a Polish spreadsheet.
- A failed lookup never produces a file; anonymous requests go to sign-in.
- Tests, lint, type check, build, database tests and smoke pass.
