<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Shared navigation shell and new tokens (S-46)

- **Plan**: context/changes/app-shell-navigation/plan.md
- **Mode**: Deep (claims verified directly against the code, no sub-agent)
- **Date**: 2026-10-31
- **Verdict**: SOUND (after fixes; was REVISE)
- **Findings**: 0 critical, 2 warnings, 0 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | WARNING |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | PASS    |
| Plan Completeness     | PASS    |

## Grounding

8/8 paths ✓ (pages, Layout, Topbar, share), symbols ✓ (`NAV_LINK`, `back` keys, `Astro.locals.user`, copy-scan regex already covers `src/layouts/*.astro`), brief↔plan ✓. `docs/reference/contract-surfaces.md` absent, check skipped. Progress↔Phase consistent.

## Findings

### F1 — Phone Menu unusable without JavaScript

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: End-State Alignment
- **Location**: Overview / Critical Implementation Details (Menu panel UX) / Phase 2 AppShell contract; brief "Open Risks"
- **Detail**: Panel starts `hidden` and only a script opens it, so with JS off Profil and Plan zakończenia terapii are unreachable on a phone (they are not in the bottom bar), contradicting "every signed-in page reachable". The lead asked for progressive enhancement; the repo gives no reason against it (no existing shell, scan tests don't constrain elements).
- **Fix**: Native `<details>`/`<summary>` as the Menu; CSS-only icon swap; JS only for Escape and focus return; add automated check that the six hrefs are in the HTML with no `hidden`.
- **Decision**: FIXED

### F2 — Page wrappers keep `min-h-screen` under the shell

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Phase 3 — Signed-in pages
- **Detail**: All seven pages wrap content in `div.min-h-screen`. Inside the shell column this sits below the phone header, so even short pages scroll by header height and the sticky bottom bar never rests at the viewport bottom naturally.
- **Fix**: Remove `min-h-screen` from those wrappers (layout class, no wording), add grep check and manual check.
- **Decision**: FIXED
