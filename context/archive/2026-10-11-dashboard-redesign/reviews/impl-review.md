<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Dashboard Redesign Implementation Plan

- **Plan**: context/changes/dashboard-redesign/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-11
- **Verdict**: REJECTED
- **Findings**: 1 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | FAIL    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

### Evidence gathered by the review

- `npm run lint`, `npm test` (11 files, 187 tests), `npx astro check` (0 errors) pass at 48e23f4.
- Text diff re-run by the reviewer: `capture.mjs` against a fresh dev server on the local Supabase (port 4341), all 12 states captured on the same Warsaw day as `baseline/before/`; `diff -r baseline/before <fresh after>` is empty. Wording and DOM order unchanged.
- Safety notices: `MEAL_PLAN_DISCLAIMER`, `CYCLE_DISCLAIMER`, `LONG_GAP_WARNING`, `PROTEIN_RULE` (rule, source, RDA source), `PROTEIN_GUARD.capNote`, `PROTEIN_CARD_NOTES.*` and both withheld messages (`PROTEIN_GUARD.lowWeightMessage`, `PROTEIN_OPT_OUT.doctorAdvisedMessage` via `proteinTarget.message`) are rendered from the constants. `data-skeleton` is only on the protein figure `<p>` (no children) and on meal `<li>` rows; the rule, notes and sources are siblings, so `[aria-busy="true"] [data-skeleton]` and `[data-skeleton] *` cannot reach any notice. No notice sits under `hidden`, `sr-only` or `aria-hidden`.
- Disclaimers moved from a warning tint to the `info` notice: this matches the approved prototype (`prototype/app.jsx:118`, `dz-notice info` with `role="note"`) and binding note 2, so it is not a finding.
- Colour literals: no hex/rgb/oklch/hsl outside `global.css`, no palette or white/black classes, no bare `text-warning` or `warning/NN` in changed `src/` files; the new guard covers them.
- Contrast (reviewer's own oklch → sRGB script over `global.css`): every planned text pair ≥ 4.5:1 and UI pair ≥ 3:1 in both themes (lowest text 5.81:1 primary on secondary, light; lowest UI 3.46:1 input on background, light).
- Untouched pages (`index`, `auth/*`, `profile`, `taper`) paint their own `bg-cosmic` surface with explicit text colours and never had `.dark`; `bg-cosmic` is still defined; no removed token is referenced. No functional breakage found.
- Pending script disables only `button[type='submit']`; no submit button has a `name`, and the nausea checkbox is never disabled, so no form field is lost.
- Manual rows 1.9 and 2.11–2.15 are unticked and listed under NEEDS HUMAN CHECK with steps (lesson "List every unverifiable manual row…" followed).

## Findings

### F1 — Theme script is a no-op; dashboard never goes dark

- **Severity**: ❌ CRITICAL
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/layouts/Layout.astro:22-33
- **Detail**: The `is:inline` script body is wrapped in `{ \`(function(){…})();\`; }`. Astro emits `is:inline`content verbatim, so the browser receives a block containing one template-string statement and never calls the function (confirmed in the reviewer's captured`/dashboard`HTML).`.dark`is never set: the dashboard is always light, while`<meta name="color-scheme" content="light dark">`still gives native controls dark UA styling on a dark OS (date picker icon on a light`bg-card`field). Phase 1 §4 and manual rows 1.9/2.15 cannot pass. The capture harness strips`<script>`, and lint/test/check/build cannot see it.
- **Fix**: Put the plain IIFE directly inside `<script is:inline>`, then confirm the rendered HTML carries the bare function.
- **Decision**: FIXED — script body is now plain JS; the rendered `/dashboard` head contains the bare IIFE.

### F2 — Disabled touch buttons keep their dark fill

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/ui/button.tsx:27 (touch size); src/pages/dashboard.astro delete and sign-out buttons
- **Detail**: `disabled:bg-muted` has the same specificity as `dark:bg-destructive` (call site) and the outline variant's `dark:bg-input/30`, but is emitted earlier, so in dark mode a pending delete button keeps the destructive fill with `disabled:text-muted-foreground` on it (1.31:1). Only visible while a form submits, and only once F1 is fixed.
- **Fix**: Add `dark:disabled:bg-muted` to the touch size's disabled treatment.
- **Decision**: FIXED — added `dark:disabled:bg-muted` to the touch size; built CSS emits it after `dark:bg-destructive`.

### F3 — Banner warning variant has no icon

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Banner.astro:32-36
- **Detail**: The warning-fill rule says "always with an icon and a label"; the unused `warning` Banner variant is a solid fill without an icon.
- **Fix**: Add an icon when the variant is first used, or drop it.
- **Decision**: SKIPPED — unused today; class not in lessons.md or another review.

### F4 — capture.mjs does not enforce a localhost BASE_URL

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: context/changes/dashboard-redesign/baseline/capture.mjs:7
- **Detail**: "Local Supabase only" is a comment; pointing `BASE_URL` at a deployed server would create and delete synthetic accounts there. No secrets or hosted URLs are hard-coded.
- **Fix**: Refuse a non-localhost `BASE_URL` unless an explicit override is set.
- **Decision**: SKIPPED — dev-only harness; class not in lessons.md or another review.

### F5 — Minor shared-component nits

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/ui/alert.tsx; src/components/ui/button.tsx:27
- **Detail**: The unused `default` Alert variant reserves an empty icon column; `disabled:cursor-not-allowed` on the touch size has no effect because the base sets `disabled:pointer-events-none`.
- **Fix**: Leave until a consumer needs them.
- **Decision**: SKIPPED — cosmetic, no consumer affected.

### F6 — Small documented layout drifts

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dashboard.astro:252, 317-321
- **Detail**: Grid placement uses `md:col-start/row-start/row-span-2` instead of named areas (same layout); the protein unit "g" is not smaller and meal figures wrap via `flex-wrap` instead of a ~420 px breakpoint. Both are recorded in `decisions.md` and keep the text diff empty.
- **Fix**: None needed.
- **Decision**: SKIPPED — documented and wording-preserving.
