<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Protein Target Guard Implementation Plan

- **Plan**: context/changes/protein-target-guard/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-06
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Success criteria: `npm test` (73 passed), `npm run lint`, `npx astro check` (0 errors, 0 warnings, 0 hints) and `npm run build` all pass on HEAD. The curl rows 2.5 and 2.6 were verified during implementation (evidence in decisions.md). Manual rows 2.7 and 2.8 are still unticked and are listed under NEEDS HUMAN CHECK.

Checked against `context/foundation/protein-rule-sources.md`, "Decisions for S-12 and S-13":

- **Boundary**: `weightKg < 50` withholds the target. Unit tests pin 49.9 kg as withheld and 50 kg as a 60 g goal, not capped (`protein.test.ts:43-60`). The profile API allows at most one decimal and a minimum of 30 kg, so 49.9 kg is the highest weight that gets withheld.
- **2.0 g/kg bound**: `min(round(w × rate), floor(w × 2.0))`. Tests pin 80 kg at 2.5 g/kg → 160 g, capped; 50.3 kg at 2.5 g/kg → 100 g (floored, not rounded up to 101 g); and 80 kg at exactly 2.0 g/kg → not capped. The live rule of 1.2 g/kg never reaches the bound, which matches decision 2.
- **A user below 50 kg can still log and remove doses**: neither `/api/doses` nor `/api/doses/delete` reads the weight. In the dashboard, the "Remove this dose" form sits outside the goal/withheld branches inside `showPlan`, and "Log next dose" (`DoseLogForm`) is outside `showPlan`. Both therefore render when the target is withheld. Row 2.6 confirmed this with curl at 45 kg.

## Findings

### F1 — Cap flag can be set at a rate of exactly 2.0 g/kg for one-decimal weights

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/protein.ts:42-49
- **Detail**: At a rate of 2.0 g/kg and 50.3 kg, `round(100.6) = 101` is larger than `floor(100.6) = 100`, so the result is `capped: true` and the cap note would render. This matches the plan contract ("capped true only when the floor is strictly lower than the unguarded value"). The live 1.2 g/kg rule cannot reach it.
- **Fix**: None needed; the behaviour follows the plan contract.
- **Decision**: SKIPPED — observation; this class is not in lessons.md or any other slice's review

### F2 — Guard provenance comment duplicated

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/services/protein.ts:4-5, :26-27
- **Detail**: The same "decisions, not clinician-reviewed findings" note appears in both the file header and above `PROTEIN_GUARD`. The plan asked for the header comment; the second copy is redundant but harmless.
- **Fix**: Drop one of the two comments.
- **Decision**: SKIPPED — observation; this class is not in lessons.md or any other slice's review

### F3 — `proteinGoalForWeight` now only used by tests

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/lib/services/protein.ts:22-24
- **Detail**: The dashboard now calls `proteinTargetForWeight`, and the unguarded `proteinGoalForWeight` has no production caller. The plan deliberately kept it, and the tests tie the two together (`expect(grams).toBe(proteinGoalForWeight(weight))`).
- **Fix**: Leave as planned; consider removing it when S-13 touches the module.
- **Decision**: SKIPPED — observation; this class is not in lessons.md or any other slice's review
