<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Drug-aware cycle day

- **Plan**: context/changes/drug-aware-cycle-day/plan.md
- **Mode**: Deep (document + targeted code grounding)
- **Date**: 2026-10-05
- **Verdict**: SOUND (after fixes)
- **Findings**: 0 critical, 2 warnings (fixed), 3 observations (judgment calls)

Grounding: paths/symbols ✓ (mealplan.ts:3, dashboard.astro:46/57/60, api/doses.ts:13, taper.astro:21, drugs.ts); brief↔plan ✓; Progress↔Phase ✓ (1.1–1.7, 2.1–2.12). State-table math re-derived for all boundaries (d=0,6,7,8,7+W,8+W,14,14+W,15+W) and literal test cases — consistent.

## Findings

### F1 — Next-dose form/status card placement ambiguous for users without weight

- **Severity**: WARNING · **Impact**: LOW · **Dimension**: Plan Completeness · **Location**: Phase 2 §3
- **Detail**: Plan placed the form "below the meal list", but the meal list and Remove button live inside the weight-gated `showPlan` block; a user with no weight would get no form, contradicting manual check 2.12.
- **Decision**: FIXED — form and card explicitly rendered outside `showPlan`.

### F2 — Phase 1 interim dashboard call used an unspecified "today"

- **Severity**: WARNING · **Impact**: LOW · **Dimension**: Plan Completeness · **Location**: Phase 1 §4
- **Detail**: The temporary switch would otherwise reintroduce a UTC/local `new Date()` date.
- **Decision**: FIXED — specified `doseCycleStatus(dose, todayInWarsaw(new Date()))`.

### F3 — "Remove this dose" unreachable without weight

- **Severity**: OBSERVATION · **Impact**: LOW · **Dimension**: Architectural Fitness · **Location**: Phase 2 §3
- **Detail**: Pre-existing gating; plan keeps it. Now that the status card shows without weight, a no-weight user can't remove a mistaken dose. Judgment call: move Remove outside `showPlan` or leave.
- **Decision**: PENDING (user)

### F4 — Late dose resets the usual injection day

- **Severity**: OBSERVATION · **Impact**: MEDIUM · **Dimension**: Blind Spots · **Location**: Implementation Approach
- **Detail**: Logging an overdue dose makes its dose_date the new anchor, so the next due date shifts. Consistent with the plan's "no moved injection day" scope, but labels say to keep the usual schedule; copy may mislead. Accept or add copy.
- **Decision**: PENDING (user)

### F5 — No duplicate/same-day guard on dose insert

- **Severity**: OBSERVATION · **Impact**: LOW · **Dimension**: Blind Spots · **Location**: Phase 2 (always-visible form)
- **Detail**: Form is always visible; a double submit inserts two same-day rows (no unique constraint). Status is unaffected (latest row wins) but Remove drops only one. Accept or guard in a later slice.
- **Decision**: PENDING (user)
