<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Dose Duplicate Guard Implementation Plan

- **Plan**: context/changes/dose-duplicate-guard/plan.md
- **Mode**: Deep (inline grounding, no sub-agent; blast radius checked by grep)
- **Date**: 2026-10-11
- **Verdict**: SOUND
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | PASS    |

## Grounding

Paths 8/8 ✓ (doses.ts, errors.ts, migrations, both pgTAP tests, DoseLogForm, dashboard), symbols ✓, brief↔plan ✓. Existing tests (`rls_isolation`, `account_deletion_cascade`) insert one dose per account per date, so the trigger does not break them. Progress↔Phase consistent.

## Findings

### F1 — Advisory lock key depends on session DateStyle

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — Migration SQL
- **Detail**: `new.dose_date::text` varies with `DateStyle`; two sessions with different settings would hash different keys and skip serialisation.
- **Fix**: Use `to_char(new.dose_date, 'YYYY-MM-DD')`.
- **Decision**: FIXED

### F2 — Human-only manual rows have no hand-off instruction

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — Manual Verification (2.9, 2.10)
- **Detail**: Browser and native-speaker rows cannot be verified unattended; lessons.md requires them listed under NEEDS HUMAN CHECK.
- **Fix**: Add an implementation note.
- **Decision**: FIXED

### F3 — Concurrency is proven only manually

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 2 row 2.7
- **Detail**: pgTAP runs in one transaction and cannot test the advisory-lock race; row 2.7 (parallel curl) covers it.
- **Fix**: None needed.
- **Decision**: ACCEPTED
