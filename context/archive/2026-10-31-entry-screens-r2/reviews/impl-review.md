<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Entry screens in the round 2 design

- **Plan**: context/changes/entry-screens-r2/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-01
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

Automated re-run: `npm test` 430 passed; `npm run lint` clean; `npx astro check` 0 errors, 0 warnings; `npm run build` complete; `git diff --stat ee4107f` over API routes, middleware, layouts, navigation, config-status, Banner, auth components and styles is empty. Manual rows 3.7–3.9 are unticked and listed under NEEDS HUMAN CHECK in decisions.md (no rubber-stamping).

## Findings

### F1 — Brand link duplicates the AppShell brand classes

- **Severity**: OBSERVATION
- **Impact**: LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Brand.astro:12
- **Detail**: Same typography as `AppShell.astro:58` but a separate focus-ring string. The plan forbids touching the shell, so a shared component is not possible in this slice.
- **Fix**: None now; unify when the shell is next touched.
- **Decision**: SKIPPED — class not in lessons.md or another slice's review.

### F2 — Signed-in home Topbar brand links to the page it is on

- **Severity**: OBSERVATION
- **Impact**: LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/components/Topbar.astro:20
- **Detail**: The brand points to `/` on home; harmless, follows the prototype.
- **Fix**: None.
- **Decision**: SKIPPED — not in lessons.md or another slice's review.
