<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: A Scan Over Every Screen Fails the Build on Hard-Coded Colours (S-26)

- **Plan**: context/changes/ui-literal-gate/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-11
- **Verdict**: APPROVED
- **Findings**: 0 critical 0 warnings 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence for the requested checks

1. Gate is real: temporary new `src/zzNew.astro` and `src/zzNew.tsx` (bg-red-500, text-white, bg-[#fff], `<style>` hex, text-warning) made `npm test` fail naming `file:line` for each; reverted, tree clean.
2. Walk: recursive, nested dirs and files directly under `src/` covered; guard test checks known files and every imported `ui/*` component. Two edge gaps noted as F1, F2.
3. Allow-list: empty; entries need reason >= 10 chars, existing file, exact count; under-count is reported as unused, over-count keeps all occurrences blocked.
4. False positives: bg-card, text-warning-foreground, border-border/50, text-transparent and `href="#abc"` did not trip.
5. LibBadge swapped to tokens only (no wording/layout change); `bg-cosmic` has no use in src (only the legacy-list and its fixtures); definition removed from global.css.
6. CLAUDE.md edit is on line 51, outside the 10x-cli markers; AGENTS.md is still a symlink to CLAUDE.md.
7. No new lesson warranted (see F1, F2).

Automated: npm run lint, npx astro check (0 errors), npm test (198 passed), npm run build all pass.

## Findings

### F1 — Walk skips symlinked directories

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Safety & Quality
- **Location**: src/lib/color-scan.repo.test.ts:33
- **Detail**: `Dirent.isDirectory()` is false for a symlink, so a symlinked directory under `src/` would not be walked. None exists today (`find src -type l` is empty).
- **Fix**: Follow symlinks via statSync if one is ever added.
- **Decision**: SKIPPED — no recurring-class match in lessons.md or other reviews.

### F2 — Extension match is case-sensitive

- **Severity**: OBSERVATION
- **Impact**: LOW
- **Dimension**: Safety & Quality
- **Location**: src/lib/color-scan.repo.test.ts:36
- **Detail**: `.TSX`/`.ASTRO` would be skipped; neither the toolchain nor the repo uses them.
- **Fix**: Add the `i` flag.
- **Decision**: SKIPPED — no recurring-class match in lessons.md or other reviews.
