<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Polish Error and Validation Messages

- **Plan**: context/changes/polish-error-messages/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-11
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

Automated criteria re-run on 2026-10-11: `npm test` (166/166), `npm run lint` (0 problems), `npx astro check` (0 errors, 0 warnings, 0 hints), `npm run build` (complete). Every redirect under `src/pages/api/` now carries a catalogue code, and all four reader pages pass through `errorMessage()`. No `searchParams.get("error"|"delete_error")` reader remains unwrapped. Manual rows 1.3, 2.9 and 3.6–3.9 are unticked and listed under NEEDS HUMAN CHECK in decisions.md with steps and owner, as the lessons.md rule requires.

## Findings

### F1 — Numbers in catalogue text are not tied to the validation rules

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/errors.ts:4,22
- **Detail**: `weak_password` hard-codes "6" and `weight_range` hard-codes "30 do 300 kg". The plan says they must agree with `MIN_PASSWORD_LENGTH` (SignUpForm.tsx), `minimum_password_length` (supabase/config.toml), `MIN_WEIGHT`/`MAX_WEIGHT` (ProfileForm.tsx) and `.min(30).max(300)` (api/profile.ts). No check enforces this, so changing a bound would leave the message wrong without any test failing. This is the same class of message-vs-validation drift as polish-screen-copy impl-review F7.
- **Fix**: Add a unit test in `src/lib/errors.test.ts` that reads those four sources and asserts that the bounds match the catalogue text.
- **Decision**: FIXED. The test was added. Changing `MAX_WEIGHT` to 250 on purpose turned it red, and the value was then restored.

### F2 — validationErrorCode searches every issue, not only the first

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/errors.ts:421-425
- **Detail**: The plan says to return the first issue's code, otherwise `invalid_input`, and to descend into `invalid_union`. The implementation returns the first known code found in any issue. The result is the same or better for users, because a known code always beats the generic text.
- **Fix**: Note it in the plan, or leave it as is.
- **Decision**: SKIPPED. The drift is benign, and this class does not appear in lessons.md or in another slice's review.

### F3 — Source scan catches raw text only when it is written inside the redirect call

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/errors.test.ts:140-151
- **Detail**: Code like `const m = error.message; context.redirect(`/x?error=${m}`)` would pass the scan. The page-side `errorMessage()` fallback still blocks the text from rendering, so the scan is defence in depth only.
- **Fix**: Also assert that redirect targets interpolate only `code` or `validationErrorCode(...)`.
- **Decision**: SKIPPED. The pages already block the text through the fallback, and this class does not appear in lessons.md or in another slice's review.
