# Profile, Account Deletion and Tapering Plan Redesign Implementation Plan

## Overview

Roadmap slice S-25 (milestone M-6 ui-redesign, PRD refs MS-02 and MS-04). The profile page (weight form, dietary exclusions, doctor-advised setting), the account-deletion danger zone and the tapering plan page are rebuilt in the user-approved "sea teal on warm paper" design (`context/design/ui-redesign/`), on the base S-23 already put in place: tokens in `src/styles/global.css`, self-hosted Source Sans 3, the `colorScheme="system"` prop of `Layout.astro`, and the restyled `Alert` variants and `Button` `touch` size. Both pages handle default, hover, focus-visible, disabled, error, empty and loading states where they apply, at 360 px and desktop, in light and dark, with touch targets of at least 44 px. The tapering disclaimer stays prominent and word-for-word unchanged; account deletion keeps its type-`DELETE` confirmation. A before/after text diff proves no wording changed. Runs in parallel with S-24; only files this slice owns are edited.

## Current State Analysis

- `src/pages/profile.astro` (61 lines): `bg-cosmic` wrapper, glass card with `white/10`, gradient h1 "Profil", `ProfileForm` and `DeleteAccountForm` as `client:load` islands, a `red-500/20` "Strefa niebezpieczna" section, a "Wróć do panelu" link (wrapped in `{" "}` spaces). Reads `?success`, `?error`, `?delete_error` through `errorMessage()`.
- `src/components/profile/ProfileForm.tsx`: native POST to `/api/profile` with `noValidate`; client validation via `ERROR_MESSAGES.weight_*` and `WEIGHT_PATTERN`/`MIN_WEIGHT`/`MAX_WEIGHT` (the last two pinned by `src/lib/errors.test.ts:171-177`); fields via `FormField` (icon inside the input, palette colours, no `aria-invalid`/`aria-describedby`); Radix `Checkbox` (`size-4`) rows for the four exclusions and the `PROTEIN_OPT_OUT.settingLabel` setting with `aria-describedby="doctor-advised-consent"` on `PROTEIN_OPT_OUT.consentStatement`; success line "Profil został zaktualizowany." in emerald; `ServerError`; `SubmitButton` with `pendingText="Zapisywanie..."`. `SubmitButton` uses `useFormStatus`, which never reports pending for a native form post, so the pending text is never shown today.
- `src/components/profile/DeleteAccountForm.tsx`: POST `/api/account/delete`; text input `confirm`; button disabled until the value is exactly `DELETE`; `ServerError` below the input; red palette classes.
- `FormField`, `SubmitButton`, `ServerError` live in `src/components/auth/`, which S-24 owns and restyles in parallel. `ProfileForm` and `DeleteAccountForm` are their only consumers outside `auth/`.
- `src/pages/taper.astro` (126 lines): `bg-cosmic` card, gradient h1 "Plan zakończenia terapii", `TAPER_DISCLAIMER` (`src/lib/services/taper.ts:14-17`, pinned in `taper.test.ts`) in an amber tint `<p role="note">`, a GET form with native `select`s (`drug`, then `dose` only when a drug is selected; labels "Lek", "Aktualna dawka {drug} (tygodniowa)"; placeholders "Wybierz swój lek…", "Wybierz swoją dawkę…"), a "Pokaż harmonogram" submit, a schedule `table` (Kiedy / Dawka; last row "Od tygodnia N" / "Zakończ"), and a "Wróć do panelu" link. Invalid `drug`/`dose` parameters resolve to "no selection"; there is no error message.
- `src/layouts/Layout.astro` already has `colorScheme?: "system"` (inline head script toggling `dark` on `<html>`). `src/components/ui/alert.tsx` renders its own per-variant icon; `warning` is a solid fill; `button.tsx` has `size="touch"` with the full-strength focus outline and dashed disabled treatment.
- `src/pages/dashboard.astro:99-102` defines the focus, link and nav-link class strings S-23 used (`FOCUS`, `LINK`, `NAV_LINK`); `:362-373` the skeleton style; the pending script follows.
- `src/lib/color-scan.repo.test.ts` gates only `DASHBOARD_FILES`; profile and taper files are not in it and must not be added (S-26). `src/lib/copy-scan.repo.test.ts` scans all pages and components for English copy.
- The S-23 capture harness (`context/archive/2026-10-11-dashboard-redesign/baseline/capture.mjs`) signs up synthetic accounts, drives state through the app's API routes, strips tags and deletes the account. `eslint.config.js` already lints `context/changes/*/baseline/*.mjs` like `scripts/**/*.mjs`.

## Desired End State

- `/profile` and `/taper` follow the OS light/dark preference and match the approved prototype (`prototype/screens1.jsx` `Profile` and `Tapering`, `prototype/dashboard.css` `.page`, `.card-pad`, `.field`, `.dz-in`, `.err`, `.chk`, `.danger-zone`, `.sched`, `.back`) in hierarchy and styling, in one column with a 720 px content width, 16 px gutters at 360 px and no horizontal scroll.
- Neither page uses `bg-cosmic`, palette classes, `white`/`black` or literal colours; `--warning` appears only as the solid disclaimer fill.
- The tapering disclaimer is a solid warning notice with icon and bold heading directly under the h1, in every state, never hidden or skeletonised.
- The danger zone is visually distinct (destructive border, heading and button) and keeps the type-`DELETE` guard.
- Profile field errors are tied to their input (`aria-invalid`, `aria-describedby`); the delete error is tied to the `DELETE` input.
- The stripped page text and the form-control attributes are identical before and after in all 15 captured states.
- `src/components/profile/*` no longer imports from `src/components/auth/`.

### Key Discoveries:

- `useFormStatus` in `SubmitButton.tsx` only tracks React form actions, so the profile save never showed "Zapisywanie..." — the loading state needs local React state set on a valid submit.
- Radix `Checkbox` renders a `button role="checkbox"` plus a bubbled hidden input inside a form; a wrapping `<label>` activates it, so the 48 px row can be the hit target while the box itself is sized with `className` at the call site (`checkbox.tsx` is not edited).
- Astro wraps slotted children of statically rendered React components in `<astro-static-slot>` (`display: contents`): spacing between children comes from `gap-*` on the parent (S-21/S-23 finding). `Alert` must be given text only inside `AlertDescription`; it draws its icon itself.
- `alert.tsx` defaults to `role="alert"`; S-23 passed `role={undefined}` for messages that had no role before and `role="note"` for disclaimers. The same applies here.
- `errors.test.ts:171-177` reads `ProfileForm.tsx` source for `const MIN_WEIGHT = 30;` and `const MAX_WEIGHT = 300;` — those lines must stay in that file.

## What We're NOT Doing

- No change to wording, its order, conditions or links on either page, in `src/lib` constants or in the error catalogue. No new user-facing strings anywhere, including `aria-label`, `title`, `placeholder`, captions and screen-reader-only text. No words from the prototype. No renames of the tapering screen.
- No two-step delete confirmation, no "Anuluj", no "Usuwanie konta..." text; no empty-schedule box; no client-side taper errors (FOLLOW-UPs).
- No site header, nav labels, theme toggle or brand mark.
- No edits to `src/layouts/Layout.astro`, `src/styles/global.css`, existing `src/components/ui/*` files, `src/components/auth/*`, `src/pages/index.astro`, `src/pages/auth/*`, `Welcome.astro`, `Topbar.astro`, `Banner.astro` or any other shared file. No new token. `bg-cosmic` stays defined.
- No change to `color-scan.repo.test.ts` (no widening; S-26).
- No change to `/api/profile`, `/api/account/delete`, middleware, database or the tapering rules; no change to decimal formatting of doses (FOLLOW-UP).

## Implementation Approach

First copy and adapt S-23's capture harness and record the "before" text and form controls for 15 states on the unmodified code. Then rebuild the tapering page (one Astro file, no shared component changes) and capture its states. Then rebuild the profile page and its two islands on profile-local field pieces, and capture all states for the final diff. Every phase leaves `npm run lint`, `npm test`, `npx astro check` and `npm run build` green. All pages and islands take colours only from token classes; shared pieces from `src/components/ui/` are used as they are and styled at the call site with `className`.

## Critical Implementation Details

- **Capture before editing**: Phase 1 runs before any source edit, on port 4361 against the local Supabase (127.0.0.1:54321, already running; never hosted credentials; never `supabase start/stop/reset`). If the "after" capture happens on a different Warsaw day, nothing in these pages is date-dependent, so no re-capture is needed; still note the capture dates in `decisions.md`.
- **DOM order is load-bearing**: the sequential text diff passes only if no text node moves. Profile: h1, form (weight, goal weight, exclusions, doctor-advised label then its consent paragraph, success, server error, submit), danger zone (heading, description, label with `DELETE`, input, error, button), back link. Taper: h1, disclaimer, form (drug label/select, dose label/select, submit), table, back link. Icons add no text.
- **Island hydration and SSR**: `ProfileForm` and `DeleteAccountForm` stay `client:load`; their SSR HTML is what the capture sees, so initial render must not differ from hydrated render (no `useEffect`-only content).
- **Dev server and build**: never run `npm run build` while the dev server on 4361 is running against the same `node_modules/.vite` cache (S-23 broke its dev server that way); stop it first. Stop the dev server before the slice reports back.

## Phase 1: Baseline capture harness

### Overview

Record the "before" text and form-control attributes of `/profile` and `/taper` in every server-renderable state, so "wording identical" and "form contract unchanged" are diffs.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/redesign-profile-and-taper/baseline/capture.mjs` (new)

**Intent**: Render each state the slice must keep and store its plain text and its form controls. Adapted from the S-23 harness (cookie jar, `Origin` header, form posts, synthetic account per state, deletion at the end).

**Contract**: `BASE_URL=http://localhost:4361 node context/changes/redesign-profile-and-taper/baseline/capture.mjs <out-dir> [--html]`. Refuses a `BASE_URL` whose host is not `localhost` or `127.0.0.1`. Per state: sign up `capture-<timestamp>-<n>@example.com`, sign in, set up through `/api/profile` and `/api/doses`, fetch the page, then delete the account via `/api/account/delete` (`confirm=DELETE`). Output per state: `<state>.txt` (remove `<script>`/`<style>` with contents, strip tags, collapse whitespace, email → `<EMAIL>`, decode entities) and `<state>.controls.txt` (one line per `input`, `select`, `option`, `button`, `textarea`, `form` in document order with `name`, `type`, `value`, `checked`, `selected`, `required`, `action`, `method`, `min`, `max`, `step` where present — no classes, ids or aria). With `--html`, also the raw HTML. States:

- Profile: `p1-empty` (new account), `p2-filled` (weight 82.5, goal 75, exclusions `vegetarian` + `gluten_free`, doctor-advised on), `p3-success` (`?success=1`), `p4-error-save` (`?error=save_failed`), `p5-error-field` (`?error=weight_format`), `p6-delete-confirm` (`?delete_error=confirm_delete`), `p7-delete-failed` (`?delete_error=account_delete_failed`).
- Taper: `t1-no-dose` (no doses), `t2-latest-dose` (Ozempic dosed today, no query), `t3-drug` (`?drug=mounjaro`), `t4-schedule` (`?drug=ozempic&dose=1`), `t5-long` (`?drug=mounjaro&dose=15`), `t6-decimal` (`?drug=wegovy&dose=1.7`), `t7-bad-drug` (`?drug=bogus`), `t8-bad-dose` (`?drug=wegovy&dose=9`).

Precondition: the dev server must have `SUPABASE_SERVICE_ROLE_KEY` (check by variable name only; never print or commit secret values), otherwise `/api/account/delete` cannot clean up the synthetic accounts. If it is missing, do not capture; record `SLICE BLOCKED: permission needed: SUPABASE_SERVICE_ROLE_KEY for local capture` rather than leaving accounts behind. Dates come from the Europe/Warsaw "today" (lesson: `todayInWarsaw`). If a state cannot be produced through the app's API, record it in `decisions.md` instead of writing to the database.

#### 2. "Before" baseline

**File**: `context/changes/redesign-profile-and-taper/baseline/before/*` (new)

**Intent**: The reference every later capture is compared with.

**Contract**: `npm run dev -- --port 4361` on the unmodified code, run the harness with `--html` into `before/`. Commit the harness and the baseline before any source edit.

### Success Criteria:

#### Automated Verification:

- "Before" text and controls captured for all 15 states in `baseline/before/` from unmodified source (`git status` shows no change under `src/` at capture time)
- The harness refuses a non-local `BASE_URL` (run once with `BASE_URL=https://example.com`, expect a non-zero exit before any request)
- Lint passes: `npm run lint`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 2: Tapering plan page in the approved design

### Overview

Rebuild `/taper` on tokens and shared components with the disclaimer as a solid warning notice, styled selects, a pending state with skeleton rows, and the design's schedule table.

### Changes Required:

#### 1. Tapering page

**File**: `src/pages/taper.astro`

**Intent**: Take layout and styling from `prototype/screens1.jsx` `Tapering` and the `.page`, `.card-pad`, `.field`, `.lbl`, `.dz-in`, `.sched`, `.back` rules in `prototype/dashboard.css`; keep every text node, condition, link and their order.

**Contract**:

- **Theme and surface**: `<Layout title="Plan zakończenia terapii" colorScheme="system">`; root `bg-background text-foreground font-sans min-h-screen text-[17px] leading-relaxed`; `main` is a one-column grid, `max-w-[720px] mx-auto`, `gap-5`, `px-4 py-6`, `md:px-8 md:py-10`. No `bg-cosmic`, no gradient text.
- **Heading**: h1 24 px / 700, `text-foreground`, same text.
- **Disclaimer**: `Alert variant="warning" role="note"` with one `AlertDescription` (not `AlertTitle`, whose `line-clamp-1` would truncate the heading) holding `<strong class="block font-bold">{TAPER_DISCLAIMER.heading}</strong>` followed by `<span>{TAPER_DISCLAIMER.body}</span>`, in the same order with the same separating space (keep a literal space or newline between the two nodes so the stripped text is unchanged). Text colour comes from the variant's `warning-foreground`; no `text-muted-foreground` on it. Outside the form and the busy region; never marked for skeleton; no `hidden`, `sr-only` or `aria-hidden` on it or an ancestor.
- **Form card**: `Card` with `rounded-xl p-5 gap-4 shadow-none border-border` (static, no `client:`); the GET form inside with `grid gap-4`. Labels 15 px semibold `text-foreground`. Both `select`s: at least 48 px, 17 px, `rounded-md`, `border border-input bg-card text-foreground`, `tabular-nums`, `hover:border-foreground`, full-strength focus outline (`focus-visible:outline-3 outline-offset-2 outline-ring`), disabled `border-dashed bg-muted text-muted-foreground cursor-not-allowed`. Remove `class="text-black"` from the options (native options inherit the page colour scheme). Same `id`, `name`, `value`, `selected` and option order. Submit: `Button type="submit" size="touch" className="w-full"` (default variant), same text.
- **Schedule table**: only when `schedule.length > 0`, as today. `rounded-lg` bordered card surface (`border border-border bg-card text-card-foreground`, `overflow-hidden`, `table-fixed`, `w-full`, `border-separate border-spacing-0` so the radius shows); header cells `bg-muted text-muted-foreground` 15 px semibold with `scope="col"`; body "Kiedy" cells become `th scope="row"` semibold (~42 % width); cells `px-3.5 py-3`, `border-b border-border` except the last row, `break-words`/`[overflow-wrap:anywhere]`, `tabular-nums`; the final "Zakończ" row's dose cell `font-bold text-primary`. Same cell text and order. Rows carry `data-skeleton` (see pending state).
- **Back link**: "Wróć do panelu" as the design's back link: `inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:text-foreground rounded-md` with the focus outline, a decorative lucide `ArrowLeft` (`aria-hidden`, 20 px) before the text; same `href`.
- **Pending state and skeleton**: a processed `<script>`: on `submit` of the taper form, set `aria-busy="true"` on the form and on the schedule table (when present) and disable the submit button (not the selects, so their values are still submitted); a `<style is:global>` block (as in `dashboard.astro:362-373`) turns `[aria-busy="true"] [data-skeleton]` cells into skeleton blocks at their current size (`color: transparent`, `background: var(--border)`, `border-radius: var(--radius-sm)`). On `pageshow` with `event.persisted`, clear busy and disabled state. No user-facing text; no literal colour.
- **Hover/focus**: every interactive element (selects, button, back link) has a hover state and the 3 px `--ring` outline with 2 px offset on `focus-visible`.

#### 2. "After" capture for the taper states

**File**: `context/changes/redesign-profile-and-taper/baseline/after/t*` (new)

**Intent**: Prove the taper wording and form contract are unchanged.

**Contract**: Run the harness with `--html` into `after/`; `diff` of every `t*.txt` and `t*.controls.txt` against `before/` is empty.

### Success Criteria:

#### Automated Verification:

- Taper text and controls diff empty for all 8 taper states: `diff` of `baseline/before/t*` vs `baseline/after/t*` (`.txt` and `.controls.txt`)
- `TAPER_DISCLAIMER` heading and body are present in every taper state's saved HTML, inside an element with `bg-warning` and `role="note"`, and not inside an element with `hidden`, `sr-only`, `aria-hidden`, `aria-busy` or `data-skeleton` (script check over the saved HTML)
- No literal colours and no warning text/tint in `src/pages/taper.astro`: a one-off Node run of `findHardCodedColors` from `src/lib/color-scan.ts` plus the four warning patterns from `color-scan.repo.test.ts` reports nothing (not committed; the gate is not widened)
- `grep -n "bg-cosmic" src/pages/taper.astro` finds nothing
- Every `a`, `button` and `select` in the saved taper HTML carries `min-h-11` or a larger minimum-height class (script check)
- Pinned disclaimer test passes unchanged: `npx vitest run src/lib/services/taper.test.ts`
- Lint passes: `npm run lint`
- Unit tests pass, including the dashboard colour gate and the copy gate: `npm test`
- Type check passes: `npx astro check`
- Build passes: `npm run build`

#### Manual Verification:

- At 360 px and desktop, light and dark, `/taper` matches the approved prototype (`Dozelia Screens.html#c=tapering&s=<n>&t=<light|dark>&w=<360|1120>`) in hierarchy and styling for: no drug, drug without dose, full schedule, long schedule (Mounjaro 15 mg), pending after submit; the long table has no horizontal scroll at 360 px
- The disclaimer is the first thing under the heading, readable in both themes, in every state including pending
- Hover and focus-visible are visible on both selects, the button and the back link; submitting shows the disabled button and skeleton rows without layout shift; browser back restores an enabled page

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 3: Profile page and account deletion in the approved design

### Overview

Rebuild `/profile`, its form and its danger zone on profile-local field pieces drawn from tokens and the existing `ui/` components, with field-tied errors, a real pending state, 48 px checkbox rows and an unmistakable deletion guard. Capture all states for the final diff.

### Changes Required:

#### 1. Profile-local form pieces

**File**: `src/components/profile/ProfileField.tsx` (new), `src/components/profile/FieldError.tsx` (new), `src/components/profile/FormMessage.tsx` (new) — names may be adjusted to fit, but they live in `src/components/profile/`

**Intent**: Replace the profile's dependence on S-24-owned `src/components/auth/*` with pieces in the approved style, so the profile does not move when S-24 merges.

**Contract**:

- `ProfileField`: props `id`, `name?`, `label`, `type`, `value`, `onChange`, `placeholder?`, `error?`, `min?`, `max?`, `step?`, `disabled?`. Renders a 15 px semibold `label` (`htmlFor`), an `Input` from `@/components/ui/input` (not edited) styled by `className`, which must explicitly override its defaults (`h-9`, `md:text-sm`, `dark:bg-input/30`, `focus-visible:ring-[3px]`, `disabled:opacity-50`, `shadow-xs`): `h-auto min-h-12 text-[17px] md:text-[17px] rounded-md border-input bg-card dark:bg-card tabular-nums hover:border-foreground shadow-none focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-ring aria-invalid:border-2 aria-invalid:border-destructive aria-invalid:ring-0 disabled:border-dashed disabled:bg-muted dark:disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100`, `aria-invalid` when `error`, `aria-describedby="<id>-error"` when `error`, and below it `FieldError`. No icon inside the input (the prototype has none). `grid gap-1.5`.
- `FieldError`: `p id={id}` with a decorative lucide `CircleAlert` (20 px, `aria-hidden`) and the message, `flex gap-2 items-start text-destructive font-semibold text-[15px]`.
- `FormMessage`: thin wrapper over `Alert` (`variant` `success` | `destructive`, `role={undefined}` to keep today's semantics) rendering the message inside `AlertDescription`, returning `null` for an empty message — replaces `ServerError` and the emerald success line.

#### 2. Profile form

**File**: `src/components/profile/ProfileForm.tsx`

**Intent**: The design's form card with the same fields, values, validation and wording; field errors tied to their inputs; a visible pending state.

**Contract**:

- Keep `WEIGHT_PATTERN`, `const MIN_WEIGHT = 30;`, `const MAX_WEIGHT = 300;` (pinned by `errors.test.ts`), `DIETARY_EXCLUSION_OPTIONS`, `validateWeight`, `noValidate`, `method`, `action`, every `name`/`value`, placeholders "np. 82,5" and "np. 75", labels, and the order of every text node.
- Wrap the form in `Card` (`rounded-xl p-5 gap-4 shadow-none border-border`); the form is `grid gap-4`.
- Weight and goal weight use `ProfileField` (same `id`, `type="number"`, `step`, `min`, `max`).
- "Wykluczenia dietetyczne": render as a `fieldset` with the text in a `legend` (15 px semibold) in place of the `span` (same text, same position), options in `grid gap-2`. Each option and the doctor-advised setting is the design's `.chk` row: `label` with `flex items-center gap-3 min-h-12 px-3 py-2 rounded-md border border-input bg-card cursor-pointer hover:border-foreground hover:bg-secondary has-[button:focus-visible]:outline-3 has-[button:focus-visible]:outline-offset-2 has-[button:focus-visible]:outline-ring`, disabled dashed and muted via `has-[button:disabled]`. The Radix `Checkbox` is sized at the call site (`className="size-6"`, its own focus ring suppressed in favour of the row outline). Same `name`, `value`, `checked` handling and `aria-describedby="doctor-advised-consent"`; `PROTEIN_OPT_OUT.consentStatement` stays a muted 15 px paragraph with that id directly after the label.
- Success: `FormMessage variant="success"` with "Profil został zaktualizowany." when `success`. Error: `FormMessage variant="destructive"` with `error`. Same position (after the doctor-advised block, before the submit).
- Pending: replace `SubmitButton` with a `Button type="submit" size="touch" className="w-full"` (default variant) whose label is "Zapisz profil" with the `Save` icon, or "Zapisywanie..." with a spinner (`border-current` based, no literal colour) and `disabled` once a valid submit has started (local `useState` set in `handleSubmit` after `validate()` passes). Inputs and checkboxes are not disabled (their values must post). Reset pending on `pageshow` with `persisted` (`useEffect` listener).
- No import from `@/components/auth/*`.

#### 3. Delete account form

**File**: `src/components/profile/DeleteAccountForm.tsx`

**Intent**: Keep today's type-`DELETE` guard and wording, in the design's danger-zone style, with the error tied to the input and a pending state.

**Contract**: Same `CONFIRM_TEXT`, POST `/api/account/delete`, `name="confirm"`, `autoComplete="off"`, disabled-until-match logic and text order. Description and label 15–17 px `text-card-foreground`/`text-muted-foreground`; the `DELETE` token `font-mono font-semibold text-destructive`. The input uses the same touch input treatment and override class list as `ProfileField` (`Input` with `className`, including the default overrides), plus `aria-invalid` and `aria-describedby="confirm-error"` when `error`; the error renders through `FieldError` with `id="confirm-error"` in today's position (between the input and the button). The button: `Button type="submit" variant="destructive" size="touch" className="w-full dark:bg-destructive"` with the `Trash2` icon and "Usuń moje konto"; the touch size's dashed muted disabled treatment applies while the value does not match. On submit, set a pending flag that keeps the button disabled. Same `form` structure: `grid gap-3`. No import from `@/components/auth/*`.

#### 4. Profile page

**File**: `src/pages/profile.astro`

**Intent**: The design's page frame and danger zone around the two islands.

**Contract**: `<Layout title="Profil" colorScheme="system">`; the same root surface and `main` grid as the taper page (`max-w-[720px]`, `gap-5`, 16 px gutters). h1 "Profil" 24 px / 700 `text-foreground` (no gradient, left-aligned as in the prototype). The danger-zone `section` gets `aria-labelledby` pointing at its h2 id, `rounded-xl border-2 border-destructive bg-card text-card-foreground p-5 grid gap-3.5`; the h2 "Strefa niebezpieczna" 20 px / 650 `text-destructive` `flex items-center gap-2` with a decorative lucide `TriangleAlert` (22 px, `aria-hidden`). The back link "Wróć do panelu" uses the same back-link treatment as the taper page; keep the surrounding `{" "}` text nodes or an equivalent so the stripped text stays identical. Same frontmatter logic. No `bg-cosmic`.

#### 5. "After" capture and final checks

**File**: `context/changes/redesign-profile-and-taper/baseline/after/*`

**Intent**: Prove all wording and form contracts are unchanged on both pages.

**Contract**: Run the harness with `--html` into `after/` (all 15 states); `diff -r baseline/before baseline/after` restricted to `.txt` files is empty (the `.html` files are expected to differ).

### Success Criteria:

#### Automated Verification:

- Text and controls diff empty for all 15 states: `diff` over `baseline/before/*.txt` vs `baseline/after/*.txt` (including `*.controls.txt`)
- In the saved profile HTML, each field error attachment is real: in `p6-delete-confirm` and `p7-delete-failed` the `confirm` input has `aria-invalid="true"` and `aria-describedby="confirm-error"`, and an element with `id="confirm-error"` contains the catalogue message (script check)
- In every profile state's saved HTML, `PROTEIN_OPT_OUT.settingLabel` and `consentStatement` are present, the doctor-advised control references `doctor-advised-consent`, and the danger zone contains "Strefa niebezpieczna", the `DELETE` token, the `confirm` input and a submit button that is `disabled` (script check)
- No profile file imports from `@/components/auth/`: `grep -rn "components/auth" src/components/profile src/pages/profile.astro` finds nothing
- No literal colours and no warning text/tint in `src/pages/profile.astro` and `src/components/profile/*`: the one-off `findHardCodedColors` + warning-pattern run reports nothing (not committed)
- `grep -rn "bg-cosmic" src/pages/profile.astro src/pages/taper.astro src/components/profile` finds nothing, and `bg-cosmic` is still defined in `src/styles/global.css`
- Every `a`, `button`, `input` (except hidden), `select` and checkbox row in the saved profile HTML carries `min-h-11` or a larger minimum-height class, directly or on its wrapping `label` (script check)
- Only owned files changed: `git diff --name-only master...HEAD` lists nothing outside `src/pages/profile.astro`, `src/pages/taper.astro`, `src/components/profile/`, new files under `src/components/ui/`, `context/changes/redesign-profile-and-taper/` and the S-25 status line in `context/foundation/roadmap.md`
- Pinned constant and bounds tests pass unchanged: `npx vitest run src/lib/errors.test.ts src/lib/services/protein.test.ts src/lib/services/taper.test.ts`
- Lint passes: `npm run lint`
- Unit tests pass, including the dashboard colour gate and the copy gate: `npm test`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Account deletion still works end to end against the local Supabase: the harness deletes each synthetic account through `/api/account/delete` with `confirm=DELETE` and gets the redirect to `/?deleted=1` (logged per state)

#### Manual Verification:

- At 360 px and desktop, light and dark, `/profile` matches the approved prototype (`Dozelia Screens.html#c=profile&s=<n>&t=<light|dark>&w=<360|1120>`) in hierarchy and styling for: default, saved, field errors, saving, delete error
- Client field errors: entering "abc" or "20" in Waga (kg) and submitting shows the catalogue message under that field in destructive colour with an icon, the input gets the 2 px destructive border, and a screen reader announces the message with the field
- Saving: a valid submit shows "Zapisywanie..." on a disabled button; after the redirect "Profil został zaktualizowany." appears
- Checkbox rows: the whole 48 px row toggles the box; hover and focus-visible outline are visible; the doctor-advised consent text stays visible under its row
- Account deletion is unmistakable: the danger zone stands apart from the form in both themes; the button stays disabled (dashed, muted) until exactly `DELETE` is typed; then it is a solid destructive button; the error state shows the message under the input
- Hover and focus-visible are visible on every control; tab order follows the DOM order

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Testing Strategy

### Unit Tests:

- `taper.test.ts` (`TAPER_DISCLAIMER`), `protein.test.ts` (`PROTEIN_OPT_OUT`), `errors.test.ts` (catalogue, weight bounds read from `ProfileForm.tsx`) must pass unchanged.
- `color-scan.repo.test.ts` (dashboard gate, unchanged) and `copy-scan.repo.test.ts` (English copy across components, which now include the new profile pieces) must pass.

### Integration Tests:

- `capture.mjs` before/after over 15 states against the local Supabase: the sequential text diff is the wording proof; the controls diff is the form-contract proof.
- Script checks over the saved HTML: disclaimer present, solid and never hidden; danger zone and doctor-advised consent present; error attachment; minimum touch-size classes.
- One-off colour-literal and warning-pattern run over the owned files (not committed).

### Manual Testing Steps:

1. `npm run dev -- --port 4361`, sign up a synthetic account on the local Supabase.
2. `/taper`: no drug, choose a drug, choose a dose, long schedule (Mounjaro 15 mg), submit and watch the pending state, browser back.
3. `/profile`: invalid weights, valid save, toggle each checkbox row with mouse and keyboard, type `DELETE` and delete the synthetic account.
4. Repeat at 360 px and desktop with the OS (or emulated `prefers-color-scheme`) in light and dark.

## Performance Considerations

No new dependency. The taper pending script is a few hundred bytes; the profile islands were already hydrated. Lucide icons are already bundled.

## Migration Notes

No data or API change. Rollback is a revert of the change's commits.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-25, MS-02, MS-04)
- Approved design: `context/design/ui-redesign/README.md`, `tokens.md`, `prototype/screens1.jsx` (`Tapering`, `Profile`), `prototype/dashboard.css`, `prototype/Dozelia Screens.html`
- Pattern followed: `context/archive/2026-10-11-dashboard-redesign/` (plan, decisions, reviews, `baseline/capture.mjs`)
- Parallel slice: S-24 `redesign-entry-screens` (owns `src/components/auth/*`, `Layout.astro`, existing `src/components/ui/*`)
- Decisions: `context/changes/redesign-profile-and-taper/decisions.md`
- Lessons applied: "Use todayInWarsaw for every calendar today", "Pin required clinical disclaimer wording…", "Format decimals with pl-PL…" (as a FOLLOW-UP, wording frozen), "List every unverifiable manual row…" (`context/foundation/lessons.md`)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture harness

#### Automated

- [x] 1.1 "Before" text and controls captured for all 15 states from unmodified source — a73603a
- [x] 1.2 The harness refuses a non-local `BASE_URL` — a73603a
- [x] 1.3 Lint passes: `npm run lint` — a73603a

### Phase 2: Tapering plan page in the approved design

#### Automated

- [x] 2.1 Taper text and controls diff empty for all 8 taper states — 73e3f6f
- [x] 2.2 `TAPER_DISCLAIMER` present, solid warning, `role="note"`, never hidden or busy, in every taper state — 73e3f6f
- [x] 2.3 No literal colours and no warning text/tint in `taper.astro` (one-off scan) — 73e3f6f
- [x] 2.4 No `bg-cosmic` in `taper.astro` — 73e3f6f
- [x] 2.5 Every link, button and select in the taper HTML has a minimum-height class of at least 44 px — 73e3f6f
- [x] 2.6 Pinned disclaimer test passes unchanged — 73e3f6f
- [x] 2.7 Lint passes: `npm run lint` — 73e3f6f
- [x] 2.8 Unit tests pass: `npm test` — 73e3f6f
- [x] 2.9 Type check passes: `npx astro check` — 73e3f6f
- [x] 2.10 Build passes: `npm run build` — 73e3f6f

#### Manual

- [ ] 2.11 `/taper` matches the prototype at 360 px and desktop, light and dark, in every listed state; no horizontal scroll
- [ ] 2.12 Disclaimer first under the heading and readable in both themes in every state
- [ ] 2.13 Hover and focus-visible on every control; pending state without layout shift; back restores the page

### Phase 3: Profile page and account deletion in the approved design

#### Automated

- [x] 3.1 Text and controls diff empty for all 15 states — 08ccc30
- [x] 3.2 Delete error tied to the `confirm` input in both delete-error states — 08ccc30
- [x] 3.3 Doctor-advised setting and consent, and the danger zone with a disabled button, present in every profile state — 08ccc30
- [x] 3.4 No profile file imports from `@/components/auth/` — 08ccc30
- [x] 3.5 No literal colours and no warning text/tint in profile files (one-off scan) — 08ccc30
- [x] 3.6 No `bg-cosmic` in owned pages; `bg-cosmic` still defined in `global.css` — 08ccc30
- [x] 3.7 Every interactive element in the profile HTML has a minimum-height class of at least 44 px — 08ccc30
- [x] 3.8 Only owned files changed — 08ccc30
- [x] 3.9 Pinned constant and bounds tests pass unchanged — 08ccc30
- [x] 3.10 Lint passes: `npm run lint` — 08ccc30
- [x] 3.11 Unit tests pass: `npm test` — 08ccc30
- [x] 3.12 Type check passes: `npx astro check` — 08ccc30
- [x] 3.13 Build passes: `npm run build` — 08ccc30
- [x] 3.14 Account deletion still works end to end against the local Supabase — 08ccc30

#### Manual

- [ ] 3.15 `/profile` matches the prototype at 360 px and desktop, light and dark, in every listed state
- [ ] 3.16 Client field errors shown under their field, styled and announced
- [ ] 3.17 Saving shows "Zapisywanie..." on a disabled button, then the success message
- [ ] 3.18 Checkbox rows toggle on the whole row with hover and focus visible; consent text visible
- [ ] 3.19 Account deletion confirmation is unmistakable in both themes
- [ ] 3.20 Hover and focus-visible on every control; tab order follows the DOM
