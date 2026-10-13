<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Nausea next to the dose it followed

- **Plan**: context/changes/nausea-next-to-dose/plan.md
- **Mode**: Deep (inline grounding)
- **Date**: 2026-10-12
- **Verdict**: SOUND (after fixes)
- **Findings**: 0 critical, 2 warnings, 1 observation

Grounding: paths ✓, symbols and dashboard line regions ✓, brief↔plan ✓, Progress↔Phase ✓.

### F1 — Unbounded nausea lookup can truncate silently

- **Severity**: WARNING / **Dimension**: Blind Spots / **Location**: Implementation Approach, Phase 2.1
- **Detail**: `max_rows = 1000`; truncation would undercount and show a false "Brak". "At most 364 rows" was inaccurate.
- **Fix**: treat >= 1000 rows as failed lookup. **Decision**: FIXED

### F2 — Window function input order unspecified

- **Severity**: WARNING / **Dimension**: Plan Completeness / **Location**: Phase 1.1, 1.3
- **Fix**: derive next date from distinct dose dates; add unsorted-input test. **Decision**: FIXED

### F3 — Smoke assertion placement and older-row coverage

- **Severity**: OBSERVATION / **Dimension**: Plan Completeness / **Location**: Phase 2.3
- **Fix**: place after the "checked" step, also assert the "Brak" line. **Decision**: FIXED
