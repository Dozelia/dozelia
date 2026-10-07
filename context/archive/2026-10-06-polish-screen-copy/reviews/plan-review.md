<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Every Screen in Polish

- **Plan**: context/changes/polish-screen-copy/plan.md
- **Mode**: Deep (inline grounding, no sub-agent)
- **Date**: 2026-10-06
- **Verdict**: SOUND (after fixes)
- **Findings**: 0 critical, 2 warnings, 1 observation

Grounding: paths 12/12 ✓, symbols ✓, brief↔plan ✓, Progress↔Phase ✓

### F1 — Scanner would flag code literals

- **Severity**: WARNING / **Impact**: MEDIUM / **Dimension**: Blind Spots / **Location**: Phase 1
- **Detail**: Scanning every string literal against markers like `weight`, `dose`, `profile`, `meal` hits zod keys, table names and field names in frontmatter/ts, forcing a long allow-list.
- **Fix**: Scan JS literals only if they contain whitespace or start uppercase; always scan JSX/template text and user-visible attributes; add fixtures.
- **Decision**: FIXED

### F2 — `drugs.ts` scanned but not translated

- **Severity**: WARNING / **Impact**: LOW / **Dimension**: End-State Alignment / **Location**: Phase 3 vs Phase 4
- **Detail**: Phase 4 scans `src/lib/drugs.ts`; its source labels (`section 4.2`, `US label`) are rendered on screen but Phase 3 never touches the file.
- **Fix**: Add `drugs.ts` to Phase 3 item 2; keep published document names.
- **Decision**: FIXED

### F3 — Unlisted auth components in scan scope

- **Severity**: OBSERVATION / **Impact**: LOW / **Dimension**: Plan Completeness / **Location**: Phase 2
- **Fix**: Name `FormField`, `SubmitButton`, `ServerError` for a check; also explicitly exclude `todayInWarsaw` (`en-CA`) from scope.
- **Decision**: FIXED
