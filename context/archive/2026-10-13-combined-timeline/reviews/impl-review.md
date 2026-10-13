<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Combined Timeline Implementation Plan

- **Plan**: context/changes/combined-timeline/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-13
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 1 observation

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence

- Plan drift: every planned file (`timeline.ts`/`.test.ts`, `errors.ts`/`.test.ts`, `TimelineList.astro`, `timeline.astro`, `middleware.ts`, `dashboard.astro`, `smoke.mjs`) matches its contract; no extra files in the slice commits (d32bb99, f41cdcb).
- Protection and data scope: `/timeline` is in `PROTECTED_ROUTES`; curl anonymous → 302 `/auth/signin`. The three reads are the existing RLS-scoped queries used by `/summary`; two throwaway accounts: A's Wegovy dose shown to A, B's `/timeline` returned 200 with the empty sentence and no Wegovy line (accounts removed afterwards).
- Cut-off / failure: any lookup error (or no client/user) → logged with code + message and one "Nie udało się wczytać osi czasu." sentence, no chart, no list. Truncation keeps only days strictly newer than the latest cut, with the "Pokazujemy wpisy od …" note; covered by unit tests (one/two truncated lists, split dose date, empty truncated list).
- Wording: only "Dawka: <drug>", "Waga: <kg>", "Dzień z nudnościami", headings, empty/failed and since note — no cause, comparison or advice.
- Dashboard diff (vs d32bb99^): only the `TIMELINE_COPY` import and one nav link. `cycle.ts`, `mealplan.ts`, `summary.astro` unchanged vs merge-base.
- Queries: one `Promise.all` of three capped reads, no sequential read (the `/summary` nausea-count read is not used).
- Gates re-run: `npm test` 313 passed, `npm run lint` 0 errors, `npx astro check` 0 errors, `npm run build` complete, `npm run smoke` against `astro preview` + local Supabase: all steps passed (incl. the 3 timeline steps).
- Manual: 2.7–2.9 ticked with curl evidence in decisions.md; 1.4, 2.10–2.12 unticked and listed under NEEDS HUMAN CHECK — no rubber-stamping.

## Findings

### F1 — Chart "too few" sentence can show under a cut-off although older weights exist

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/timeline.astro:57
- **Detail**: When another list (e.g. 52-dose cap) sets `since`, the chart gets only weights newer than `since`; with fewer than two such weights it prints "Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary." even if the user saved older weights. Mitigated: the "Pokazujemy wpisy od …" note sits directly above the chart and scopes it. Needs a year of weekly doses with almost no weights in it to reach.
- **Fix**: Leave as is; if it shows up, pass a scoped variant of the too-few sentence when `since` is set.
- **Decision**: SKIPPED — observation; no same class in lessons.md or another slice's review.
