<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Polish Error and Validation Messages

- **Plan**: context/changes/polish-error-messages/plan.md
- **Mode**: Deep (grounding and code checks done inline)
- **Date**: 2026-10-06
- **Verdict**: REVISE → SOUND after fixes
- **Findings**: 0 critical, 3 warnings, 1 observation

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | WARNING |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

Paths ✓ (all API routes, pages, forms, smoke script, vitest config exist), symbols ✓ (zod schemas and redirect lines match the plan), brief↔plan ✓. No `docs/reference/contract-surfaces.md` in this repo, so that check was skipped. `milestone/polish-and-performance` exists locally.

## Findings

### F1 — Plan ignores the S-17 merge into the same files

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Completeness
- **Location**: Implementation start / Phases 2–3
- **Detail**: S-17 edits SignInForm, SignUpForm, ProfileForm, DeleteAccountForm, dashboard.astro and profile.astro, and lands on the milestone branch first. The plan cites pre-merge line numbers and never says to merge.
- **Fix**: Add a "Prerequisite" section: start by merging `milestone/polish-and-performance`, keep S-17 copy, locate edits by symbol.
- **Decision**: FIXED

### F2 — `errorMessage` lookup is open to prototype keys

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — errors.ts contract
- **Detail**: `?error=constructor` or `toString` indexed into a plain object returns a function, breaking the "never returns its input / fallback is the only branch" guarantee.
- **Fix**: Use `Object.hasOwn`; add tests for `constructor` and `toString`.
- **Decision**: FIXED

### F3 — Union errors on `goal_weight` lose their specific code

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: End-State Alignment
- **Location**: Phase 1 `validationErrorCode`, Phase 2 profile route
- **Detail**: `goal_weight` is `z.union([z.literal(""), decimalKg])`. In zod 4 a failed union yields one `invalid_union` issue with a generic message and the real issues in `issue.errors`. `goal_weight=500` would show `invalid_input`, not `weight_range`.
- **Fix**: `validationErrorCode` descends into `invalid_union` nested errors; add unit test and curl step 2.8.
- **Decision**: FIXED

### F4 — Source scan would match legitimate `console.error` lines

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 2 — source scan test
- **Detail**: The plan logs raw errors with `console.error(error.message)`, so a whole-file `error.message` check would fail on its own implementation.
- **Fix**: Scope the assertion to `context.redirect(...)` calls.
- **Decision**: FIXED
