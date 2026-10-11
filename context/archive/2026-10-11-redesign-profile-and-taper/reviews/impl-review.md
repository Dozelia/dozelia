<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Profile, Account Deletion and Tapering Plan Redesign

- **Plan**: context/changes/redesign-profile-and-taper/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-11
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Evidence gathered by the reviewer

- Re-ran `capture.mjs --html` (dev server on port 4361, local Supabase 127.0.0.1:54321 from the worktree `.dev.vars`/`.env`) into a scratch folder: all 30 `.txt` + `.controls.txt` files are byte-identical to `baseline/before/`; 15/15 synthetic accounts deleted (`/?deleted=1`). Dev server stopped afterwards.
- Wider attribute diff over the saved HTML (id, for, name, type, value, placeholder, autocomplete, disabled, aria-describedby, aria-invalid, role, href, method, action, novalidate, min, max, step on input/select/option/button/form/label/a): identical in all 15 states except the planned `aria-invalid="true"` + `aria-describedby="confirm-error"` on the `confirm` input in p6/p7. The delete submit is `disabled` in SSR in every profile state (type-`DELETE` guard intact); `autoComplete="off"` kept.
- Dark mode: the head theme script was extracted from every saved state and executed in a Node VM with a fake `matchMedia`: it is plain JS (no `type` attribute), toggles `dark` on `<html>` for both preferences and registers a change listener. Rendered CSS has `.dark { --background: … }` token overrides, `.bg-background { background-color: var(--background) }`, and `dark:` utilities compile to `:is(.dark *)`.
- Contrast (computed from `global.css` tokens, light/dark): muted-fg on card 7.04/7.61, destructive on card 6.55/5.83, primary on background 6.59/10.26, warning-fg on warning 7.79/9.37, primary-fg on primary 6.59/10.03, destructive-fg on destructive 6.27/6.24, muted-fg on muted 6.18/6.78, input border on card 3.61/3.96 (≥3:1). Touch: inputs, selects, buttons, checkbox rows `min-h-12`; back links `min-h-11`; checkboxes 24 px inside 48 px clickable label rows.
- Colours: no palette classes, white/black or literals in owned files; every token used is defined; `warning` only as the solid disclaimer Alert. Disclaimer rendered from `TAPER_DISCLAIMER` in every taper state, `role="note"`, outside busy/skeleton regions.
- File ownership: slice commits (`ba6c9f3..HEAD`) touch only `src/pages/{profile,taper}.astro`, `src/components/profile/*` and the change folder; no edits to shared ui/auth/layout files.
- `npm run lint`, `npx astro check` (0 errors), `npm test` (187 pass), `npm run build`: green.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Findings

### F1 — capture.mjs localhost guard bypassable via URL userinfo

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: context/changes/redesign-profile-and-taper/baseline/capture.mjs:9
- **Detail**: The host was read with `/^https?:\/\/([^/:]+)/`; `BASE_URL=http://localhost:4361@evil.com` passes the check while `fetch` sends requests to `evil.com`, which would sign up and delete accounts on a remote server.
- **Fix**: Parse with `new URL()`, check `hostname`, reject any `username`/`password` and unparsable URLs.
- **Decision**: FIXED — guard now uses `new URL(BASE_URL).hostname` and rejects userinfo; `http://localhost:4361@evil.com`, `https://example.com`, `not a url`, `http://user@localhost:4361` exit 2; `http://127.0.0.1:…` passes.

### F2 — Taper doses shown with a dot, not pl-PL decimals

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/taper.astro:89, src/pages/taper.astro:128
- **Detail**: `{dose} mg` and `${step.doseMg} mg, raz w tygodniu` render "0.25 mg" / "1.7 mg", against the lessons.md rule "Format decimals with pl-PL for display". Pre-existing; this slice freezes wording, so it is correctly left unchanged and already a FOLLOW-UP.
- **Fix**: Change in a separate wording change approved by the user.
- **Decision**: ACCEPTED-AS-RULE: Fix pre-existing wording-rule violations in a wording change, not in a wording-frozen slice (not fixed here — wording frozen).

### F3 — Colour gate does not cover the profile and taper files

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/color-scan.repo.test.ts:8
- **Detail**: `DASHBOARD_FILES` lists only dashboard files; owned files were checked with a one-off scan. The plan forbids widening the gate; roadmap S-26 owns it.
- **Fix**: Widen the gate in S-26.
- **Decision**: ACCEPTED — depends on roadmap slice S-26 (ui-literal-gate); justification in decisions.md.

### F4 — Minor undocumented visual drifts

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/taper.astro:41, src/pages/profile.astro:67
- **Detail**: Selects use `text-card-foreground` (plan: `text-foreground`; same value on a card surface); danger-zone h2 is `font-semibold` (600, plan: 650). Row focus outline moved from the label to the checkbox (documented in decisions.md).
- **Fix**: None needed.
- **Decision**: SKIPPED — visual-only, within the design; class not in lessons.md or another review.

### F5 — Client validation does not move focus to the first invalid field

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/profile/ProfileForm.tsx:91
- **Detail**: On a failed client check the errors appear and are tied to their inputs, but focus stays on the submit button. Pre-existing behaviour; the delete pending state likewise has no visible label (adding one would need new wording).
- **Fix**: Focus the first `aria-invalid` input after `validate()` fails.
- **Decision**: SKIPPED — pre-existing; class not in lessons.md or another review.
