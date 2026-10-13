<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Combined Timeline Implementation Plan

- **Plan**: context/changes/combined-timeline/plan.md
- **Mode**: Deep (grounding by direct inspection, no sub-agent)
- **Date**: 2026-10-13
- **Verdict**: SOUND (after fixes)
- **Findings**: 0 critical, 2 warnings, 0 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | PASS    |
| Plan Completeness     | WARNING |

## Grounding

Paths 8/8 ✓ (doses/weights/nausea services, chart, middleware, smoke, dashboard nav), symbols ✓ (doseHistoryQuery, weightHistoryQuery, nauseaListQuery, formatDoseDate, formatWeightKg, DRUG_LABELS, NAV_LINK), brief↔plan ✓, Progress↔Phase ✓. `docs/reference/contract-surfaces.md` absent — skipped.

## Findings

### F1 — Smoke step cannot see the weight line

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Smoke coverage
- **Detail**: The signed-in timeline step sits after "summary lists doses…", but the smoke script logs its weight only later (scripts/smoke.mjs:244), so no `Waga:` line or chart is ever asserted.
- **Fix**: Add a second step after "summary lists the weight entry" expecting `Waga: 82,5 kg`.
- **Decision**: FIXED

### F2 — Verification 2.5 diffs against moving master and skips the dashboard

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Success Criteria 2.5
- **Detail**: `git diff master` shows S-42's summary.astro changes in reverse once S-42 merges, and the command never checks the "dashboard diff is only the nav link" claim.
- **Fix**: Use `git merge-base master HEAD` and add a dashboard diff check.
- **Decision**: FIXED
