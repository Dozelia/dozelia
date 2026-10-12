<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Dose Edit Any

- **Plan**: context/changes/dose-edit-any/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-12
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Evidence:

- Plan adherence: `update.ts` drops only the `latestDoseQuery` lookup, its error branch and the `latest?.id !== doseId` check; schema, `.eq("id").eq("user_id").select("id")`, error mapping and 0-row → `dose_invalid` unchanged. `DoseHistory.astro` adds a per-row `<details>` with the accessible name built only from `DOSE_EDIT_COPY.toggle`, `DRUG_LABELS`, `formatDoseDate`, and `DoseLogForm` with `idPrefix` `edit-<id>-` (distinct from the dose card's `edit-`). `dashboard.astro` passes `todayIso`. pgTAP `plan(22)` with the 23505 older-dose assertion and the moved-forward ordering assertion; cycle unit case with the planned values. The `rowPrefix` helper is a recorded adaptation (English-copy scan), same id values.
- Scope: no migration, policy, trigger, delete or dose-card change; no new Polish wording.
- Safety: ownership still enforced by the route's `user_id` filter and `doses_update_own` RLS; cross-account POST verified `dose_invalid` (2.10). Each form is its own radio-group scope (`name="drug"` per form), so 52 forms do not interfere.
- Success criteria (re-run at review): `npm test` 213/213, `npm run lint` 0 errors, `npx astro check` 0 errors, `npm run build` complete, `npm run test:db` 69 tests PASS. Manual 1.5 and 2.6–2.10 have recorded evidence in `decisions.md`; 2.11 (browser) is unticked and listed under NEEDS HUMAN CHECK.

## Findings

### F1 — FOCUS class string duplicated from dashboard

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/DoseHistory.astro:19 (copy of src/pages/dashboard.astro:99)
- **Detail**: The focus-outline class string is copied verbatim into the component; a later change to the dashboard's focus style would leave history toggles behind.
- **Fix**: Extract a shared constant (e.g. in `src/lib/utils.ts`) when a third copy appears.
- **Decision**: SKIPPED — observation; class not recorded in lessons.md or any other slice's review.

### F2 — Cycle unit test orders by date only

- **Severity**: 🔍 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/services/cycle.test.ts:136
- **Detail**: The test-local `latest` helper sorts by `dose_date` only, not the real `dose_date desc, created_at desc`; it pins the arithmetic, while the real ordering is proven by the pgTAP assertion. Mirrors the existing S-28 case at line 115.
- **Fix**: None needed; the pgTAP ordering assertion covers the real query.
- **Decision**: SKIPPED — observation; class not recorded in lessons.md or any other slice's review.
