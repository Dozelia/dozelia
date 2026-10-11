<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Entry Screens Redesign Implementation Plan

- **Plan**: context/changes/redesign-entry-screens/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-11
- **Verdict**: NEEDS ATTENTION (resolved by triage: F1 fixed, F2 accepted as merge-order risk)
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

## Independent re-verification (reviewer, not taken from decisions.md)

- **Wording/attributes**: re-ran `capture.mjs --html` for states 1–14 against dev on 4351 (local Supabase 127.0.0.1:54321, checked in `.dev.vars`/`.env` by host only). The `.txt` of all 14 states is byte-identical to `baseline/before/`.
- **Form contract**: a script over the before/re-captured HTML compared every `form`/`input`/`button`/`a`/`textarea`/`select` in order. It covered `action`, `method`, `name`, `type`, `value`, `href`, `id`, `for`, `required`, `autocomplete`, length and pattern limits, `role` and `aria-live`. The result is identical in all 14 states. Sign-in and sign-up still post `email`/`password`(/`confirmPassword`) to `/api/auth/signin|signup`, and sign-out still posts to `/api/auth/signout`. The account-delete form (`confirm=DELETE`) is S-25's and is untouched. Capture state 2 exercised it successfully. Server errors stay inside the form after the fields, as they were before. `html-checks.mjs` passes on the re-capture.
- **Safety/clinical text**: none of these screens has a disclaimer, tapering or protein text (grep). The account-deleted notice and every server error are present and not hidden (`html-checks.mjs`).
- **Colours**: no palette classes, `white`/`black` or literals, no `text-warning` and no warning tint. Every token used exists in `global.css`. `src/` changes are limited to S-24 owned files.
- **Dark mode**: the rendered `<head>` of the home (signed out, deleted, signed in), sign-in, sign-up and confirm-email pages has a classic inline `<script>` (no `type`). Its body is a plain IIFE. Executed in a VM with a stubbed `matchMedia`, it adds `.dark` when the OS is dark, removes it when the OS is light, and registers a change listener. `global.css` has `.dark { --background … }` and `@custom-variant dark (&:is(.dark *))`.
- **Contrast** (computed from the oklch tokens): every text pair is at least 5.8:1 in both themes. The input border on the card is 3.6:1 in light and 4.0:1 in dark, and the ring is at least 5:1. Every interactive element carries `min-h-11`, `min-h-12` or `size-11` (`html-checks.mjs`).
- **Lessons**: no decimals are shown on these screens, so there are no pl-PL violations, before or after. No pinned disclaimer applies here.

## Findings

### F1 — buttonVariants merged without cn(): overrides lose to base classes

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Topbar.astro:6-9; src/components/Welcome.astro:23-31; src/pages/auth/confirm-email.astro:32
- **Detail**: `buttonVariants()` output is joined with override classes through `class:list`, which does not resolve Tailwind conflicts. CLAUDE.md requires `cn()`. In the built CSS, `.text-sm` (25202) is emitted after `.text-base` (25012) and `.px-4` after `.px-3.5`. As a result the Topbar buttons render at 14 px instead of the planned 16 px. `focus-visible:ring-[3px]` (38535) is emitted after `ring-0` (38245), so a half-alpha 3 px ring stacks on the focus outline on the Topbar buttons, the home CTAs and the confirm-email link. `dark:hover:bg-input/50` also beats `hover:bg-secondary`, so the outline buttons in dark mode lose the design hover. This is the same class as dashboard-redesign F2: a utility silently loses on CSS emit order.
- **Fix**: Build the class strings with `cn(buttonVariants(…), …)` and add `dark:hover:bg-secondary` to the outline overrides.
- **Decision**: FIXED — `cn(buttonVariants(…), …)` passed to `class:list` in Topbar, Welcome and confirm-email, with `dark:hover:bg-secondary` added to the outline overrides. The rendered HTML now has `text-base`/`text-[17px]`, `ring-0` and no `ring-[3px]` or `dark:hover:bg-input/50`. The text and contract re-capture is still identical. ACCEPTED-AS-RULE: Merge shared variant classes with overrides through cn().

### F2 — Shared auth field restyle hurts /profile legibility until S-25 merges

- **Severity**: ⚠️ WARNING
- **Impact**: 🔬 HIGH — architectural stakes; think carefully before deciding
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/FormField.tsx:48,86 (consumed by src/components/profile/ProfileForm.tsx:92,109)
- **Detail**: On this branch `profile.astro:44` still has the dark `bg-cosmic` page without `colorScheme`. The shared `FormField` label is now `text-foreground` (dark in light mode), so the profile field labels (weight, height) sit at roughly 1.3:1 on the near-black page. S-24 cannot edit the profile files. `slice/redesign-profile-and-taper` already removes `bg-cosmic` and passes `colorScheme="system"` (`profile.astro:48` there), so the regression exists only if S-24 reaches master without S-25.
- **Fix A ⭐ Recommended**: Accept as risk tied to the merge order, and record that S-25 must merge into `milestone/ui-redesign` before the milestone PR to master.
  - Strength: the fix already exists on the S-25 branch. Nothing has to be added to this slice or across ownership.
  - Tradeoff: the milestone branch shows the problem between the two merges.
  - Confidence: HIGH — verified `profile.astro` on the S-25 branch.
  - Blind spot: the orchestrator's merge order is not visible from here.
- **Fix B**: Add an optional "on dark" tone prop to `FormField` for the profile form.
  - Strength: correct regardless of merge order.
  - Tradeoff: adds API that is dead after S-25 merges, and S-25 would have to pass the prop from a file S-24 cannot edit.
  - Confidence: LOW — needs a change in S-25-owned files to work.
  - Blind spot: S-25 has already restyled ProfileForm.
- **Decision**: ACCEPTED (Fix A ⭐) — depends on an external decision (merge order on `milestone/ui-redesign`). S-25 already removes `bg-cosmic` from profile; justification is in decisions.md.

### F3 — Server error alert present at page load is not announced

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/ServerError.tsx:11
- **Detail**: `role="alert"` on content rendered with the page is usually not announced by screen readers. The message is still visible and inside the form, and before the redesign it had no live role at all.
- **Fix**: Leave it, or tie the message to the form via `aria-describedby` later.
- **Decision**: SKIPPED — OBSERVATION; class not in lessons.md or another slice's review.

### F4 — Password toggle announces its state twice

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/auth/PasswordToggle.tsx:17-19
- **Detail**: The `aria-pressed` attribute and the label that swaps between "Pokaż hasło" and "Ukryj hasło" both carry the state, so it is read twice. Changing the label is not allowed (pinned wording).
- **Fix**: Drop `aria-pressed`, or keep it as is.
- **Decision**: SKIPPED — OBSERVATION; class not in lessons.md or another slice's review.

### F5 — Banner re-implements Alert variant styling

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Banner.astro:12-36
- **Detail**: Banner copies the icon, border and grid map of `alertVariants`, and builds its icon class with a template literal. The two can drift apart.
- **Fix**: Render `Alert` inside `Banner` when S-26 touches it.
- **Decision**: SKIPPED — OBSERVATION; class not in lessons.md or another slice's review (dashboard-redesign F3 was a missing icon, which is now fixed, not duplication).

### F6 — Form stays read-only if a slow POST is cancelled

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/SignInForm.tsx:38-55; src/components/auth/SignUpForm.tsx:53-70
- **Detail**: If the user presses Stop or Esc during the native POST, `submitting` stays true until the page is reloaded. Back navigation through bfcache and server redirects are handled.
- **Fix**: Reset on a timeout if it is ever reported.
- **Decision**: SKIPPED — OBSERVATION; class not in lessons.md or another slice's review.

## Triage summary

- Fixed: F1 (+ lesson)
- Accepted: F2 (Fix A, merge-order risk)
- Skipped: F3, F4, F5, F6
- Post-fix gates: `npm run lint` clean (0 problems), `npx astro check` 0 errors, `npm test` 193 passed, `npm run build` ok, `npm run smoke` against dev all PASS, text and contract re-capture of states 1–14 identical to `before/`, `html-checks.mjs` passed, theme script verified in a VM, 0 capture accounts left, dev server stopped (curl → 000).
