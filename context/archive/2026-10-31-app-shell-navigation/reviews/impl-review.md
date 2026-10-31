<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Shared navigation shell and new tokens (S-46)

- **Plan**: context/changes/app-shell-navigation/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-31
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Automated gates re-run during review: `npm test` 400/400, `npm run lint` clean, `npx astro check` 0 errors / 0 warnings (15 pre-existing hints in design prototype files), `npm run build` complete. `grep min-h-screen src/pages` finds only auth and `/shared/[token]` (out of scope, already a FOLLOW-UP). Manual rows 3.11–3.15 are unticked and listed under NEEDS HUMAN CHECK (no rubber-stamping).

## Findings

### F1 — Open Menu panel does not close on outside click or focus loss

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/layouts/AppShell.astro:147-158
- **Detail**: The native `<details>` stays open until Menu is pressed again or Escape is used. Tapping elsewhere leaves the panel over the content. Plan only requires Escape and focus return.
- **Fix**: Optional script: close on outside `click`. Not in plan scope.
- **Decision**: SKIPPED — low impact, no matching class in lessons.md or other slice reviews.

### F2 — Two navigation landmarks on phone share the label "Główna nawigacja"

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/layouts/AppShell.astro:77, 134
- **Detail**: Panel nav and bottom bar carry the same aria-label. Already accepted in plan review; wording rule allows no new strings.
- **Fix**: Revisit after the native-speaker check (3.15).
- **Decision**: ACCEPTED — depends on an external decision (native-speaker wording check), recorded in decisions.md.
