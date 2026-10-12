<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Dose Duplicate Guard Implementation Plan

- **Plan**: context/changes/dose-duplicate-guard/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-12
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Automated re-run on 2026-10-12: `npm run lint` clean; `npm test` 200 pass; `npx astro check` 0 errors; `npm run build` ok; `npm run test:db` PASS (54). Manual 2.9/2.10 stay unticked and are listed under NEEDS HUMAN CHECK. 2.6–2.8 have curl evidence in decisions.md.

## Findings

### F1 — Unchanged-key update of a legacy duplicate is refused

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261011120000_doses_refuse_duplicate.sql:31-33
- **Detail**: `before update of user_id, drug, dose_date` fires when those columns appear in the SET list even with unchanged values. On a row that is one of two pre-existing duplicates, saving it with the same key raises 23505. Reproduced in a rolled-back psql transaction (`update ... set dose_date = <same>` → `ERROR: doses_same_drug_date`). It cannot happen today because there is no update policy. S-28 (dose-edit) reuses this rule, and an edit form that sends every field would hit it on legacy rows.
- **Fix**: Add a forward migration that replaces the function with an early `return new` for an UPDATE whose user_id, drug and dose_date are unchanged. Add a pgTAP assertion for it.
- **Decision**: FIXED — `supabase/migrations/20261012120000_doses_refuse_duplicate_skip_unchanged_key.sql` + new `lives_ok` in `dose_duplicate_guard.test.sql` (plan 14); `npm run test:db` PASS (55).

### F2 — Any 23505 on dose insert maps to dose_duplicate

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/errors.ts:89-91
- **Detail**: A primary-key collision on `id`, which in practice cannot happen with uuid defaults, would also show the duplicate message. The plan accepts this.
- **Fix**: Optionally also match `message === "doses_same_drug_date"`.
- **Decision**: SKIPPED — observation; no matching class in lessons.md or other reviews.

### F3 — Lookup index built without CONCURRENTLY

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261011120000_doses_refuse_duplicate.sql:7
- **Detail**: `create index` takes a write lock on `public.doses` while it builds. The table is small. Supabase migrations run in a transaction, so CONCURRENTLY is not available there anyway.
- **Fix**: None needed at this volume.
- **Decision**: SKIPPED — observation; no matching class in lessons.md or other reviews.
