<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Dashboard load step: loader with logged failures and no false empty states

- **Plan**: `context/changes/refactor-opportunities/plan.md`
- **Mode**: Deep (claims verified inline, no sub-agent)
- **Date**: 2026-12-06
- **Verdict**: REVISE → SOUND after fixes
- **Findings**: 1 critical, 0 warnings, 0 observations

Second pass. The first pass (2026-12-05) found F1–F4: the read failure forced by an RLS policy, the nausea
fallback, the uncommitted `deps:check` and the hierarchy-test markers. All four were fixed in the plan, and this
pass confirmed that the fixes hold.

## Verdicts

| Dimension             | Verdict | After triage |
| --------------------- | ------- | ------------ |
| End-State Alignment   | PASS    | PASS         |
| Lean Execution        | PASS    | PASS         |
| Architectural Fitness | PASS    | PASS         |
| Blind Spots           | PASS    | PASS         |
| Plan Completeness     | FAIL    | PASS         |

## Grounding

7/7 paths ✓, 6/6 symbols ✓ (`loadNauseaCounts`, `nauseaSinceQuery`, `latestDoseQuery`, `doseHistoryQuery`,
`latestWeightQuery`, `nauseaTodayQuery`), brief↔plan ✓.

Checks of the earlier fixes:

- Neither the middleware nor the layouts read `profiles`, so `revoke select` breaks only the dashboard's read.
- The plan disclaimer sits at the top of the plan section (`dashboard.astro:302`), outside the meal list.
- The dependency-cruiser rule `not-to-dev-dep` excludes `^src/test/`, so a test that imports the harness is allowed.

## Findings

### F1 — The test stub has no `gte`, so the loader throws under it

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Critical Implementation Details; Phase 1, change 1
- **Detail**: The stub has `eq`, `is`, `order`, `range`, `limit`, `single` and `maybeSingle`
  (`src/test/route-harness.ts:78-102`), but no `gte`. `nauseaSinceQuery` calls `.gte("day_date", …).order(…)`
  (`services/nausea.ts:29`), so `loadNauseaCounts` throws a `TypeError` whenever the history has a dose. The `gte`
  filter is never recorded either, so the matcher cannot tell the two `nausea_days` reads apart.
- **Fix**: In phase 1, add `gte(...)` to the stub, recording its filter like `eq`. The self-test proves that a
  failure matched on `gte` does not reach the `eq` read.
- **Decision**: FIXED
