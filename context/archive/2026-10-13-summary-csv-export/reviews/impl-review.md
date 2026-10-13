<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: CSV export of the summary data

- **Plan**: context/changes/summary-csv-export/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-13
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Focus checks requested by the lead:

- **Owner-only rows**: reads go through the user's session-scoped SSR client, so owner-only RLS applies (pgTAP proves isolation). No explicit `user_id` filter as a second guard — see F1.
- **Anonymous requests**: `!locals.user` → 302 `/auth/signin` before any read; unconfigured Supabase → redirect with no read. Smoke step "summary export redirects anonymous user" covers it. OK.
- **Failed lookup never yields a complete-looking file**: `fetchAllRows` returns `rows: null` on any page error, stops only on an empty page (survives a lower `max_rows`), and fails on the page bound; the route wraps each read in try/catch and redirects to `/summary?error=export_failed` after logging `{ code, message }` per failed kind. OK.
- **CSV escaping / formula safety**: RFC 4180 quoting is implemented but not tested (F2). No formula neutralisation, but no cell holds user-supplied text (F3).

## Findings

### F1 — Export queries rely on RLS alone for ownership

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/summary-export.ts:82-103
- **Detail**: `exportDosesPage`, `exportWeightsPage` and `exportNauseaPage` read whole tables with no `.eq("user_id", …)`. Not exploitable today (anon-key session client, RLS on), but this route dumps every row, so an RLS slip or a future service-role client would export other accounts' data. Same class was raised in first-dose-to-mealplan impl-review; `src/pages/api/nausea.ts:34` and `src/pages/api/doses/update.ts:40` pair RLS with an explicit `user_id` filter.
- **Fix**: Pass `user.id` from the route into the page queries and add `.eq("user_id", userId)` to each.
- **Decision**: FIXED

### F2 — Planned RFC 4180 quoting test is missing

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/services/summary-export.test.ts
- **Detail**: Phase 1 test contract lists "RFC 4180 quoting of a field containing `;`/`"`"; no test exercises `csvField` quoting, so the escaping rule is unpinned.
- **Fix**: Add a builder test with cells containing `;`, `"` and a newline, asserting the quoted/doubled output.
- **Decision**: FIXED

### F3 — No spreadsheet-formula neutralisation in csvField

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/summary-export.ts:13-15
- **Detail**: Cells starting with `=`, `+`, `-`, `@` are not prefixed. Every cell today comes from constants (`SUMMARY_CSV_COPY`, `DRUG_LABELS`), DB `date` columns or a CHECK-bounded numeric, so no user text can reach a cell. Becomes relevant only if a free-text column (e.g. notes) is added.
- **Fix**: If a free-text column is ever exported, prefix cells beginning with `= + - @ \t \r` with `'`.
- **Decision**: SKIPPED — not exploitable; class not in lessons.md or other reviews.

### F4 — Offset paging is not snapshot-consistent

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/summary-export.ts:66-79
- **Detail**: A row inserted or deleted by the same user between two page reads could be duplicated or skipped. Only reachable with >1000 rows in one table and a concurrent write from another tab; the plan expects far fewer rows for years.
- **Fix**: None now.
- **Decision**: SKIPPED — negligible; class not in lessons.md or other reviews.
