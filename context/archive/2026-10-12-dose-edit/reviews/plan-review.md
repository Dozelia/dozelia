<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Dose Edit Implementation Plan

- **Plan**: context/changes/dose-edit/plan.md
- **Mode**: Deep (grounding done inline; no sub-agent — claims checked directly against code)
- **Date**: 2026-10-12
- **Verdict**: SOUND (after fixes)
- **Findings**: 0 critical, 1 warning, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

Paths ✓ (migrations, doses.ts, delete.ts, dashboard.astro, DoseLogForm.astro, errors.ts, copy-scan test, rls test), symbols ✓ (`todayInWarsaw`, `doseCycleStatus` cycleDay = d+1 → 10, `rls_test_affected`, `defaultDrug`/`submitLabel` props), brief↔plan ✓, Progress↔Phase ✓ (1.1–1.4, 2.1–2.11).

## Findings

### F1 — WITH CHECK canary would pass vacuously

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM
- **Dimension**: Blind Spots
- **Location**: Phase 1 §2 Isolation test
- **Detail**: The existing `rls_isolation_canary_doses_update` already has `with check (true)`; permissive policies OR together, so a re-assignment canary created alongside it proves nothing about the new policy's WITH CHECK.
- **Fix**: Create the new canary before the existing one and drop it afterwards (restore ownership); run the 42501 assertion and positive control before any canary.
- **Decision**: FIXED

### F2 — Third copy of the latest-dose query left out of the shared helper

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Architectural Fitness
- **Location**: Phase 2 §1 Shared dose helpers
- **Detail**: `src/pages/taper.astro:26-32` repeats the same ordering; plan claims the helper prevents drift but omits it.
- **Fix**: Switch taper.astro's fallback read to `latestDoseQuery`.
- **Decision**: FIXED

## Considered, not findings

- Check-then-update race on "latest": harmless (RLS + owner filter still hold); accepted.
- Same-date different-drug tiebreak via `created_at`: documented in plan as the existing dashboard rule.
