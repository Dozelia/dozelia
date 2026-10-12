<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Weight log with a trend

- **Plan**: context/changes/weight-log/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-12
- **Verdict**: APPROVED
- **Findings**: 0 critical 1 warning 7 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Automated: `npm run lint` clean, `npx astro check` 0 errors, `npm test` 247 passed. Manual 3.6 is unticked (browser-only), see decisions.md.

## Findings

### F1 — No canaries for the insert and delete policies on weight_entries

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/database/rls_isolation.test.sql (weight_entries block)
- **Detail**: Attack assertions for insert and delete had no canary proving they go red when only their own policy is opened (lesson: prove each pgTAP guard fails when only its own rule is weakened).
- **Fix**: Add an open-insert and an open-delete canary, plan(46) → plan(48).
- **Decision**: FIXED — two canaries added, `npm run test:db` 99 tests PASS.

### F2 — No canary for the weight_kg check constraint

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/database/weight_entries_unique.test.sql:38-54
- **Detail**: throws_ok pins the constraint name; no drop-check canary.
- **Fix**: Optional drop-check canary.
- **Decision**: SKIPPED — class already recorded in lessons.md ("Prove each pgTAP guard fails when only its own rule is weakened"); a duplicate entry would add nothing.

### F3 — Failed history query renders as the empty state

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Safety & Quality
- **Location**: src/pages/weight.astro:17-21
- **Detail**: The query error is discarded; same behaviour as dashboard.astro for doses.
- **Fix**: Show an error alert when the query errors.
- **Decision**: SKIPPED — matches sibling pattern; FOLLOW-UP recorded.

### F4 — Deleting a missing id reports success

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/weights/delete.ts:32-41
- **Detail**: Idempotent delete, same as doses/delete.ts.
- **Decision**: SKIPPED.

### F5 — No lower bound on entry date

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/weights.ts:25-31
- **Detail**: 0100-01-01 is accepted.
- **Decision**: SKIPPED — doses have no floor either; no rule in the PRD.

### F6 — Duplicate "Dziennik wagi" headings and nested cards

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Pattern Consistency
- **Location**: src/components/WeightHistory.astro:28-29, src/pages/weight.astro:51
- **Decision**: SKIPPED — visual, covered by manual row 3.6.

### F7 — Smoke does not exercise update; delete depends on id capture

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs
- **Decision**: SKIPPED — update route verified by unit and pgTAP coverage; FOLLOW-UP recorded.
