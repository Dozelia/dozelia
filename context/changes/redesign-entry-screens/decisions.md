# Decisions — redesign-entry-screens (S-24)

Unattended run. Each question below was auto-answered with the option the planner marked Recommended, chosen by the autonomy-contract rules: least risk to user data and security, reversible, smallest scope, existing repo patterns (S-23 `dashboard-redesign`), matches roadmap S-24 (MS-02, MS-04) and the binding notes in `context/design/ui-redesign/README.md`.

## Plan

- plan — Complexity assessment and question budget? → MEDIUM, 8 questions — four pages, one layout, six auth components and three home components change, plus a text-capture harness; no data, API, migration or token change; the S-23 base (tokens, font, Alert, `touch` button, theme prop) already exists.
- plan — `FormField` and `SubmitButton` (owned by S-24 under `src/components/auth/`) are also rendered by S-25's `src/components/profile/ProfileForm.tsx`. How may they change? → restyle them in place with tokens and keep the props contract backwards compatible (only optional props added, none removed or renamed, `icon` stays required) — S-25 may not edit `auth/*`, so a breaking change would fail its build after the merge; the profile form picks up the new look for free, which matches S-25's goal.
- plan — How do the entry screens pick light or dark? → pass the existing `colorScheme="system"` prop of `Layout.astro` from `index.astro`, `auth/signin.astro`, `auth/signup.astro` and `auth/confirm-email.astro`; the Layout default stays unchanged — S-25 pages (`profile`, `taper`) keep their behaviour until S-25 passes the prop itself, so S-24 changes nothing behind S-25's back.
- plan — The prototype gives the entry screens a header with the "Dozelia" brand mark (`Header mode="min"` / `mode="out"`). Add it? → no: restyle the existing `Topbar.astro` in place as the design's logged-out bar (card surface, bottom border, 44 px controls) with its existing words and DOM order, and add no header to the auth pages — the task forbids a site header and new labels, and a brand mark would add a text node to the diff (FOLLOW-UP from S-23 stays open).
- plan — How is the "loading" state produced, given the forms post natively (`action="/api/auth/..."`) and React 19's `useFormStatus` only reports pending for function actions? → the sign-in and sign-up forms set their own `submitting` state in `handleSubmit` once validation passes and pass it to `SubmitButton` through a new optional `pending` prop (OR-ed with `useFormStatus`), so the button shows the existing pending text and the disabled treatment; inputs become `readOnly` with `aria-disabled` (not `disabled`, which would drop their values from the POST); a `pageshow` handler with `event.persisted` resets the state after browser back — no new text, no architecture change.
- plan — How is "wording identical" proven for screens whose copy is partly client-only (validation messages, pending text, placeholders, `aria-label`)? → three checks: (1) a capture script renders 15 server states and stores stripped text plus the values of `placeholder`, `aria-label`, `title`, `alt` and `value` attributes, before and after, diff must be empty; (2) a literal snapshot of every string literal and JSX text in the owned files, before and after, must be identical as a multiset (moved literals allowed only inside the same file); (3) the existing `errors.test.ts` keeps pinning the catalogue. Capture before any source edit.
- plan — The home page's CTAs: today "Zaloguj się" is the filled button and comes first; the prototype makes "Załóż konto" the filled one and puts it first. Which wins? → keep the DOM order (the sequential text diff depends on it) and take the emphasis from the design: "Załóż konto" filled (`default`), "Zaloguj się" outline, both `touch` size; the same emphasis in the Topbar — styling only, no reorder.
- plan — Confirm-email shows an emoji (✅ / 📧) that the design replaces with nothing. Keep it? → keep the emoji as it is (it is a text node in the stripped-text baseline) and mark its wrapper `aria-hidden`; the link to sign-in takes the design's primary-button look (`touch`, full width) — dropping it would change the text diff.
- plan — The sign-in/up fields carry a leading icon (`Mail`, `Lock`) that the prototype does not show. Keep it? → keep it in `text-muted-foreground` — `icon` is a required prop used by S-25's `ProfileForm`, removing it would be a breaking change across the slice boundary.
- plan — Phase breakdown? → approve 3 phases (baseline harness, no source edit; auth screens and shared auth components; home page, Topbar, Banner, after-capture and checks).

## FOLLOW-UP

- FOLLOW-UP: S-25 — `ProfileForm.tsx` renders `FormField` and `SubmitButton` from `src/components/auth/`; after S-24 merges, the profile form shows the new field, error and button treatment, and `SubmitButton` accepts an optional `pending` prop the profile form could use for its own loading state (S-25 decides).
- FOLLOW-UP: S-25 — `profile.astro` and `taper.astro` can pass `colorScheme="system"` to `Layout` to follow the OS theme like the dashboard and the entry screens.
- FOLLOW-UP: S-26 — the entry-screen files (`src/pages/index.astro`, `src/pages/auth/*`, `src/components/auth/*`, `Welcome.astro`, `Topbar.astro`) should join the colour gate; S-24 checks them with a one-off scan only and does not widen `color-scan.repo.test.ts`.
- FOLLOW-UP: Shared site header with brand mark (still open from S-23); needs user-approved nav wording.

## Plan review (2026-10-11)

Verdict: SOUND after fixes. Grounding: paths/symbols ✓ (FormField, SubmitButton, ServerError, Banner, Layout, color-scan, tokens `info`/`warning-foreground`/`destructive` exist); ownership, no new tokens, no global.css/gate edits, warning-as-fill-only, wording-diff-before-edit, 44 px, both themes all checked and consistent.

- plan-review — F1 test file would not run if written as .tsx/JSX (vitest includes only `*.test.ts`) → fixed: `.ts` with `createElement` — verified in vitest.config.ts.
- plan-review — F2 `ServerError` is shared with S-25 DeleteAccountForm/ProfileForm; restyle must keep irreversible-delete error unmistakable → fixed: contract states single prop + destructive treatment, S-25 files untouched (existing `git diff --quiet -- src/components/profile` check).
- plan-review — F3 server-error field tie ambiguity (roadmap risk) → chose safer option: keep server error in place/source, do not invent new ties; 3.3 now also asserts it sits inside the form after the fields.
- plan-review — F4 FormField input lost the icon/endContent padding → fixed: `pl-10`, `pr-12` with endContent.
- plan-review — F5 safety notices: none exist on these screens (grep) → recorded in Current State; no change needed.

## Implementation (unattended run)

- phase 1 — Exec mode for each phase? → implement in this context — no subagent needed; keeps gates and captures in one place.
- phase 1 — `npm run lint` fails on master HEAD already: the archived `context/archive/2026-10-11-dashboard-redesign/baseline/capture.mjs` (immutable) trips type-checked rules. → my own baseline scripts carry `eslint-disable`; the lint gate is judged on `npx eslint . --ignore-pattern context/archive` (everything except the immutable archived file) — FOLLOW-UP: add `context/archive/**` to eslint ignores (outside slice scope).
- phase 1 — Roadmap file had uncommitted edits before the run (S-24 `planning`) → flipped S-24 to `in-progress` in the working tree, left unstaged per skill rule.
- phase 1 — `astro dev` daemonizes (`npm run dev` returns at once, stop with `npx astro dev stop`) → polled with `baseline/wait.mjs`.
- phase 2 — Evidence: auth states 4–14 text+attribute diff vs before = empty (11/11 same, dev); `npx vitest run src/components/auth` 6 pass; `npm test` 193 pass; `npx astro check` 0 errors; `npm run build` ok; one-off scan (`baseline/scan.mjs`, uses `findHardCodedColors`) clean on auth pages/components (only Welcome/Topbar flagged, Phase 3); `npm run smoke` against dev all PASS. Dark mode: rendered auth head has `<meta name="color-scheme" content="light dark">` + inline script toggling `.dark` on `documentElement`; built CSS contains `.dark{--background:…}` and `@custom-variant dark (&:is(.dark *))`.
- phase 2 — `FormField` gained optional `hintId` (hint keeps place; `aria-describedby` points to it only while shown) — additive, ProfileForm unaffected.
- phase 3 — Banner placement: `Banner.astro` owns its width/margin (`mx-auto mt-4 w-[calc(100%-2rem)] max-w-[1000px]`), so `index.astro` does not wrap the deleted notice in an extra container (plan allowed "through Banner itself"); Layout's missing-config banner gets the same placement without touching `Layout.astro`.
- phase 3 — Feature card headings render as `h2` (were `h3`, under an h1): same text, correct outline; no text diff.
- phase 3 — Capture harness fixes made during the run: (a) tag stripping now allows `>` inside quoted attributes (`has-[>svg]:px-3` leaked into the text); `baseline/recheck-before.mjs` proves the fixed regex reproduces the saved BEFORE text from the saved BEFORE html, so before/after stay comparable; (b) captures are written outside the repo and copied in, because writing `.html` under the project made the dev server reload and serve empty bodies (guard added: <500 byte body fails the state).
- phase 3 — Evidence: text+attribute diff `diff -r -x '*.html' baseline/before baseline/after` = empty for all 15 states (dev 1–14, preview 15). Literal snapshot diff = 3 lines, none is wording: removed SVG path data (`M7 11V7a5…`, heuristic false positive) and the removed inline star-field CSS in Welcome.astro, added the Banner icon class template literal (`size-[22px] translate-y-px ${icon}`, false positive). `baseline/html-checks.mjs` over the 15 saved HTMLs: "Twoje konto zostało usunięte." and every server error (states 5–9, 11–13) present, not hidden/sr-only/aria-hidden, each server error inside the `<form>`; every `a`/`button`/non-hidden `input` carries `min-h-11`/`min-h-12`/`size-11`+ (negative test with an injected `sr-only` made the script fail, so it is not vacuous). No `bg-cosmic` in owned files, `@utility bg-cosmic` still at `global.css:139`; one-off scan (`baseline/scan.mjs`) 14 owned files 0 findings; no `text-warning`/warning tint; `src/styles/global.css`, `src/lib/*`, `src/components/ui/*`, `src/components/profile/*` unchanged vs the starting commit `ba6c9f3`; changed files in `src/` are only owned ones. `npm test` 193 pass; `npx astro check` 0 errors; `npm run build` ok; `npm run smoke` against dev all PASS (also after the home-page change); both servers stopped (curl → connection refused), no `capture-*@example.com` accounts left (`baseline/leftover.mjs`).
- phase 3 — `git diff master` in the plan's 3.7/3.8 would also list S-23's files because local `master` is behind this branch's base (merge-base a864a77); used the starting commit `ba6c9f3` as the reference instead.
- phase 3 — Dark mode: preview home and sign-in HTML carry `<meta name="color-scheme" content="light dark">` and the inline script that toggles `.dark` on `documentElement`; built CSS defines `.dark{--background:oklch(19% .018 205);…}`.
- phase 3 — `npm run lint` still reports only the immutable archived `context/archive/2026-10-11-dashboard-redesign/baseline/capture.mjs` (pre-existing at the starting commit); `eslint . --ignore-pattern "context/archive/**"` is clean.

## NEEDS HUMAN CHECK

Browser user, light + dark, 360 px and ~1120 px. Prototype: `context/design/ui-redesign/prototype/Dozelia Screens.html#c=<login|register|confirm|home>&s=<n>&t=<light|dark>&w=<360|1120>`. Start `npm run dev -- --port 4351` first.

- 2.9 — open `/auth/signin`, `/auth/signin?error=invalid_credentials`, `/auth/signup`, `/auth/signup?error=email_taken`, `/auth/confirm-email` and compare with the prototype screens in hierarchy/styling (default, field errors, server error, loading, password shown).
- 2.10 — Tab through each auth page: hover and focus-visible ring visible on fields, password toggles, submit buttons, links; tab order matches reading order.
- 2.11 — Submit the empty sign-in/sign-up forms: each message appears under its field (red text + icon, red 2 px border) and a screen reader reads the message with the field; submit a valid form: the button shows the spinner + "Logowanie..."/"Tworzenie konta...", is disabled; press browser Back: the form is enabled again.
- 2.12 — With the browser inspector, check password toggle, links, submit button are ≥ 44 px tall/wide.
- 3.16 — `/`, `/?deleted=1` signed out, and `/` signed in with a long e-mail at 360 px: compare with the prototype `c=home`; Topbar wraps without horizontal scroll.
- 3.17 — Hover and focus-visible visible on the Topbar buttons, both CTAs and the notice link; tab order Topbar → CTAs.
- 3.18 — Set the OS to dark, hard-reload the entry screens: they load dark with no light flash; repeat in light.
- 3.19 — Unset `SUPABASE_URL`/`SUPABASE_KEY` in `.dev.vars` (restore afterwards), load `/`: the missing-config notice shows as an error notice (icon, text, link unchanged).

## FOLLOW-UP (found while implementing)

- FOLLOW-UP: add `context/archive/**` to the ESLint ignores — the immutable archived `capture.mjs` makes `npm run lint` fail on master.
- FOLLOW-UP: `astro dev` is flaky when `node_modules/.vite` is wiped (dep optimizer: "route-cache … does not exist"), and writing files inside the project while it runs triggers reloads; start it a second time if it exits before ready.
- FOLLOW-UP: S-26 — the `Banner` now carries its own width/margin; the dashboard does not render it today, but any future caller inherits `max-w-[1000px]`.

## Implementation review (2026-10-11, unattended)

Triage rule from the orchestrator: fix every CRITICAL; fix a WARNING when its impact is LOW or MEDIUM, or take ⭐ Recommended when it is HIGH; skip an OBSERVATION unless its class is already in lessons.md or another review; accept as risk only what depends on an external decision.

- impl-review — Proceed option? → Triage findings now — the unattended contract requires triage in this run.
- impl-review — F1 buttonVariants merged without cn() (WARNING, LOW) → Fix now + record as lesson — LOW impact, so fix; same class as dashboard-redesign F2 (utility lost on CSS emit order), so it is recorded in lessons.md.
- impl-review — Lesson entry approve? → Append — unattended; fields written from the two review findings.
- impl-review — Also apply the fix to the current code? → Yes — fix now — the triage rule requires fixing LOW-impact WARNINGs.
- impl-review — F2 /profile labels on bg-cosmic until S-25 merges (WARNING, HIGH) → Fix A ⭐ accept as merge-order risk — depends on an external decision: the orchestrator must merge S-25 (which already drops bg-cosmic in `profile.astro`) into `milestone/ui-redesign` before the milestone PR to master.
- impl-review — F3–F6 OBSERVATIONs → Skip — no matching class in lessons.md or another slice's review.
- impl-review — Evidence: the reviewer re-ran the 14-state dev capture (local Supabase 127.0.0.1:54321): text and attributes are identical to before/. A form-contract script (action/method/name/type/value/href/id/for/required/autocomplete/role) shows identical results in all 14 states. `html-checks.mjs` passed. The head theme script executed in a VM toggles `.dark` correctly for OS dark and light. Contrast computed from the tokens is ≥ 5.8:1 for every text pair. `npm run lint` is clean, `npx astro check` has 0 errors, `npm test` passes 193, `npm run build` is ok and `npm run smoke` is all PASS. 0 capture accounts are left and the dev server is stopped. State 15 (preview confirm-email) was not re-captured: the review fix changes only the link class there, not text.
- ACCEPTED RISK: /profile field labels are hard to read on `bg-cosmic` while only S-24 is merged — resolved by S-25, which must land in the milestone before the master PR.
