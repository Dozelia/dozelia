<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Entry screens in the round 2 design

- **Plan**: context/changes/entry-screens-r2/plan.md
- **Mode**: Deep (inline grounding, no sub-agent: plan is small and presentational)
- **Date**: 2026-10-31
- **Verdict**: REVISE -> SOUND after fixes
- **Findings**: 1 critical, 1 warning, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | FAIL    |
| Plan Completeness     | PASS    |

## Grounding

Paths 8/8 ok (pages, Topbar, Welcome, layouts, app-shell test, capture.mjs), symbols ok (AppShell brand/FOCUS at lines 58/31, only 2 emoji in src), Progress<->Phase consistent, brief<->plan ok.

## Findings

### F1 - Criterion 2.5 diffs against `master`, which can never be empty

- **Severity**: CRITICAL / **Impact**: LOW / **Dimension**: Blind Spots / **Location**: Phase 2 success criteria, Progress 2.5
- **Detail**: HEAD (ee4107f) is ahead of master (6d2ca5c); the stated command already shows 3 changed files (navigation.ts, global.css, ...) from earlier slices.
- **Fix**: diff against the branch base `ee4107f`.
- **Decision**: FIXED

### F2 - Topbar gets three flex children under `justify-between`

- **Severity**: WARNING / **Impact**: MEDIUM / **Dimension**: Architectural Fitness / **Location**: Phase 2 item 5
- **Detail**: Adding Brand as a third child of a `justify-between` row centres the "Nie jesteś zalogowany" text instead of keeping text and buttons together at the right as in the prototype.
- **Fix**: wrap existing content in `ml-auto flex flex-wrap items-center gap-3`; brand stays left.
- **Decision**: FIXED

### F3 - Emoji regex is broader than emoji

- **Severity**: OBSERVATION / **Impact**: LOW / **Dimension**: Blind Spots / **Location**: Phase 2 item 6(c)
- **Detail**: `\p{Extended_Pictographic}` also matches ©, ™, ↔ etc. Today only the two target emoji match, so the test passes; a future "©" would trip it.
- **Decision**: ACCEPTED (strict is the safer default; failure message names the character)
