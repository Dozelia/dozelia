<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Therapy-Exit Tapering Schedule

- **Plan**: context/changes/therapy-exit-tapering-plan/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-05
- **Verdict**: APPROVED
- **Findings**: 0 critical 1 warnings 1 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Findings

### F1 — Unverified tapering rule is live for all signed-in users

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/taper.ts:4-5, src/pages/taper.astro
- **Detail**: The ladder (2 → 1 → 0.5 → 0.25 mg) and the 4-week step are a placeholder that no clinician has confirmed. The plan accepts this and the page carries a prominent "informational only, not medical advice, not confirmed by a clinician" notice; the risk is health-adjacent content reaching real users on prod.
- **Fix**: Have the user or a clinician confirm or replace the rule before relying on it (single file, `taper.ts`); until then keep the notice as is.
- **Decision**: ACCEPTED (risk accepted per plan: rule delegated by user, disclosed on the page; confirming the rule with the user or a clinician is the user follow-up)

### F2 — Dose strings must match exactly ("1.0" is rejected)

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/services/taper.ts:8-10
- **Detail**: `parseTaperDose` compares `String(dose) === raw`, so `?dose=1.0` or `?dose=01` shows no schedule. Matches the plan's "exact string match" contract; only hand-edited URLs are affected, since the form always sends canonical values.
- **Fix**: None needed.
- **Decision**: SKIPPED (matches the plan contract; hand-edited URLs only)
