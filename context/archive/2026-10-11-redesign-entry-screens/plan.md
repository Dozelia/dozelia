# Entry Screens Redesign Implementation Plan

## Overview

Roadmap slice S-24 (milestone M-6 ui-redesign, PRD refs MS-02 and MS-04). Sign-in, sign-up, confirm-email and the home page (with the account-deleted notice, the logged-out/logged-in `Topbar` and the `Banner`) are rebuilt in the user-approved "sea teal on warm paper" design (`context/design/ui-redesign/`), on the base S-23 already put in place: mapped tokens in `src/styles/global.css`, self-hosted Source Sans 3, the `colorScheme="system"` prop of `Layout.astro`, the restyled `Alert` and the `touch` button size. Every screen handles default, hover, focus-visible, disabled, error (tied to its field), loading and, where it applies, empty, at 360 px and desktop, light and dark, with touch targets of at least 44 px. Wording stays exactly as it is today, proven by a before/after diff. The slice runs in parallel with S-25 and edits only the files it owns.

## Current State Analysis

- `src/pages/auth/signin.astro`, `signup.astro` and `confirm-email.astro` draw a centred glass card on `bg-cosmic` with literal palette classes (`bg-white/10`, `text-blue-100/60`, `from-blue-200`, `text-purple-300`). Sign-in and sign-up resolve `?error=` through `errorMessage()` (`signin.astro:6`), which `errors.test.ts:153-159` asserts. Confirm-email switches copy on `import.meta.env.DEV` (`confirm-email.astro:4`), so dev and preview render different text.
- `src/components/auth/SignInForm.tsx` / `SignUpForm.tsx` are `client:load` islands that validate on submit against `ERROR_MESSAGES` and otherwise post natively to `/api/auth/*`. `FormField.tsx` renders a raw `<input>` with literal classes (`bg-white/10`, `border-red-400/60`, `text-red-300`), shows the error under the field but does **not** tie it to the input (no `aria-invalid`, no `aria-describedby`). `PasswordToggle.tsx` is a 16 px icon button (no 44 px target). `ServerError.tsx` is a red tint paragraph. `SubmitButton.tsx` uses `Button` with purple overrides and `useFormStatus()`, which never reports pending for a string `action` (native POST), so there is no visible loading state today.
- `FormField` and `SubmitButton` are also used by S-25's `src/components/profile/ProfileForm.tsx:3-4,92,109,171`.
- `src/pages/index.astro` renders `<Banner variant="info">Twoje konto zostało usunięte.</Banner>` when `?deleted=1`, then `Welcome.astro` (cosmic orbs, star field with inline `rgba()`, gradient h1, two CTA links, three feature cards with inline SVG). `Topbar.astro` shows the signed-in email with "Panel"/"Wyloguj się", or "Nie jesteś zalogowany" with "Zaloguj się"/"Załóż konto", as small purple links.
- `Banner.astro` (also rendered by `Layout.astro:36-49` for missing config) uses scoped CSS: `info` and `error` are `color-mix` tints with tinted text, `warning` is a solid fill without an icon (S-23 impl-review F3).
- `Layout.astro` already has `colorScheme?: "system"` (`:9,21-32`); only `dashboard.astro` passes it.
- `src/lib/color-scan.repo.test.ts` gates `DASHBOARD_FILES`, which includes `Layout.astro`, `Banner.astro`, `button.tsx`, `card.tsx`, `alert.tsx`, `input.tsx`, plus the warning-as-text guard. The entry-screen files are not gated (S-26 widens it).
- `button.tsx` has the `touch` size (48 px, 17 px semibold, full-strength ring outline, dashed muted disabled treatment). `alert.tsx` renders one lucide icon per variant itself. `bg-cosmic` lives at `global.css:139` and is still used by `profile.astro` and `taper.astro` (S-25).
- None of the four screens carries a clinical disclaimer or safety notice today (grep for disclaimer wording in the owned files finds nothing), so no safety text is at risk; the always-visible requirement applies to the account-deleted notice and the server error messages (checked in 3.3).
- `scripts/smoke.mjs` asserts the sign-in page shows "Nieprawidłowy adres e-mail lub hasło." and hides raw query text; account deletion redirects to `/?deleted=1`. Local Supabase has `enable_confirmations = false`.

## Desired End State

- The four screens use only token classes, follow the OS light/dark preference, and look like the approved prototype (`Dozelia Screens.html` screens `login`, `register`, `confirm`, `home`) in hierarchy and styling, at 360 px and desktop.
- Every field error is tied to its input (`aria-invalid="true"`, `aria-describedby` = the error element's id) and shown in `text-destructive` with an icon; the server error is a destructive `Alert` with an icon.
- Submitting a valid sign-in or sign-up form shows the existing pending text on a disabled `touch` button, with read-only fields in the disabled treatment; browser back restores an enabled form.
- `Banner` variants are notice boxes with an icon: `info` and `error` on the card surface with a coloured border and icon, `warning` a solid fill with an icon.
- No `bg-cosmic`, literal palette class, `white`/`black` or colour literal remains in any owned file; `bg-cosmic` still exists in `global.css`.
- Stripped text plus captured attributes are identical before and after in all 15 states, and the literal snapshot of the owned files is unchanged.

### Key Discoveries:

- `useFormStatus` only tracks React function actions; with `action="/api/auth/signin"` the pending branch of `SubmitButton.tsx:20` is dead, so loading must come from the form's own state.
- Disabling inputs in the submit handler can remove them from the POST body (the entry list is built after the `submit` event, and React may flush the re-render first); use `readOnly` + `aria-disabled` on inputs and disable only the button.
- `confirm-email.astro:4` copy depends on `import.meta.env.DEV`, so the "after" proof needs both a dev capture and a preview capture.
- S-23 finding: dev server and `npm run build` sharing `node_modules/.vite` broke the dev server; build only with the dev server stopped.
- S-23 finding: icons as Astro slot children break `has-[>svg]`; in `.astro` files render icons explicitly in their own element, not as slot children of shared React components.

## What We're NOT Doing

- No change to any wording, its order, its conditions or links, including `placeholder`, `aria-label`, `title` and pending text. No words from the prototype ("Informacja", "Błąd", "Pokaż"/"Ukryj" as visible text, the new hero lead, the new feature descriptions, the confirm-email two-button layout text).
- No site header, brand mark, mobile menu or nav labels on any screen (FOLLOW-UP). `Topbar` keeps its words and DOM order.
- No change to `src/styles/global.css`, no new token. `bg-cosmic` stays defined (S-26 deletes it); only its uses in owned files go.
- No widening of `color-scan.repo.test.ts` (S-26). Owned files are checked by a one-off scan.
- No change to `profile.astro`, `taper.astro`, `src/components/profile/*`, `dashboard.astro`, `DoseLogForm.astro`, API routes, middleware or `src/lib/*`. No breaking change to `FormField` or `SubmitButton` props.
- No change to `Layout.astro`'s default behaviour; it changes only if a defect forces it, and then additively.
- No edits to existing `src/components/ui/*` files unless an additive variant turns out to be necessary; none is expected.
- No client-side validation rule changes, no new validation messages, no theme toggle.

## Implementation Approach

First, with the source untouched, build a capture harness and record the "before" text and a literal snapshot. Then restyle the shared auth pieces and the three auth pages on the existing tokens, adding the field-error wiring and the pending state. Then restyle the home page, `Topbar` and `Banner`, capture "after" in dev and preview, and run the diffs and checks. Each phase leaves `npm run lint`, `npm test`, `npx astro check` and `npm run build` green. Dev server on port 4351 only; stop it before building and before the slice ends.

## Critical Implementation Details

- **Capture before editing**: Phase 1 runs on the unmodified tree (the commit this plan sits on). The preview "before" requires a build of that tree; build with the dev server stopped. If the "after" capture runs on a later day, nothing date-dependent is captured on these screens, so no re-capture is needed.
- **DOM order is load-bearing**: the sequential text diff passes only if no text node moves. Restyle in place: the server error stays inside the form after the fields, the CTA order stays "Zaloguj się" then "Załóż konto", the `Banner` stays before `Welcome`, the `Topbar` stays inside `Welcome`.
- **Pending state without dropping form values**: set the forms' `submitting` state only after validation passes and never `preventDefault` a valid submit; inputs go `readOnly` (+ `aria-disabled="true"`), never `disabled`.
- **Shared-component compatibility**: `FormField` and `SubmitButton` keep every existing prop with the same meaning; new props are optional with defaults that reproduce today's behaviour, so `ProfileForm.tsx` compiles and behaves unchanged after the merge.

## Phase 1: Baseline harness and "before" capture

### Overview

Record what the entry screens say today, server-rendered and in client-only strings, before any source edit.

### Changes Required:

#### 1. Text and attribute capture harness

**File**: `context/changes/redesign-entry-screens/baseline/capture.mjs` (new)

**Intent**: Render every server state of the four screens and store its plain text and user-facing attribute values, so "wording identical" is a diff. Modelled on `context/archive/2026-10-11-dashboard-redesign/baseline/capture.mjs` (cookie jar, `Origin` header, form posts, fresh synthetic account deleted at the end).

**Contract**: `BASE_URL=http://localhost:4351 node context/changes/redesign-entry-screens/baseline/capture.mjs <out-dir> [--html] [--only=<state>,…]`. Refuses any `BASE_URL` whose host is not `localhost` or `127.0.0.1`. Local Supabase only (already running; never hosted credentials, never `supabase start/stop/reset`). Per state it writes `<n>-<state>.txt` with two sections: the stripped text (remove `<script>`/`<style>` with contents, strip tags, decode entities, collapse whitespace, replace the account email with `<EMAIL>`), then `--- attributes ---` and one line per element in document order for `placeholder`, `aria-label`, `title`, `alt` and the `value` of buttons/submit inputs. Astro island props (`astro-island` `props`/`component-url` attributes) are excluded. States:

1. `home-signed-out` — `/`
2. `home-deleted` — sign up, sign in, `POST /api/account/delete` (confirm `DELETE`), follow the `/?deleted=1` location
3. `home-signed-in` — `/` with a signed-in session
4. `signin-default` — `/auth/signin`
5. `signin-invalid-credentials` — `?error=invalid_credentials`
6. `signin-raw-query` — `?error=Invalid%20login%20credentials` (catalogue fallback)
7. `signin-service-unavailable` — `?error=service_unavailable`
8. `signin-email-not-confirmed` — `?error=email_not_confirmed`
9. `signin-rate-limited` — `?error=rate_limited`
10. `signup-default` — `/auth/signup`
11. `signup-email-taken` — `?error=email_taken`
12. `signup-weak-password` — `?error=weak_password`
13. `signup-disabled` — `?error=signup_disabled`
14. `confirm-email-dev` — `/auth/confirm-email` against `npm run dev`
15. `confirm-email-prod` — `/auth/confirm-email` against `npm run preview` (`--only=confirm-email-prod`)

Every synthetic account created is deleted in a `finally` block.

#### 2. Literal snapshot script

**File**: `context/changes/redesign-entry-screens/baseline/literals.mjs` (new)

**Intent**: Prove client-only copy (validation messages, pending text, placeholders, `aria-label`, labels) is unchanged in the owned source, which the server capture cannot see.

**Contract**: `node context/changes/redesign-entry-screens/baseline/literals.mjs <out-file>` reads `src/pages/index.astro`, `src/pages/auth/*.astro`, `src/components/auth/*.tsx`, `Welcome.astro`, `Topbar.astro`, `Banner.astro`, `Layout.astro`, extracts every string literal and JSX/Astro text node that contains a letter with Polish or Latin characters and is not a class list, import path, URL path, attribute name, CSS or identifier-only token (heuristic: contains a space or a Polish diacritic, or is a JSX/Astro text node), and writes them sorted per file as `<file>\t<text>`. Run on the unmodified tree into `baseline/literals-before.txt`. Fall-through rule: if a token is ambiguous, keep it in the snapshot (false positives only make the check stricter; any intended difference must be explained in `decisions.md`).

#### 3. "Before" capture

**File**: `context/changes/redesign-entry-screens/baseline/before/*.txt` (new), `baseline/literals-before.txt` (new)

**Intent**: The reference for the Phase 3 diff.

**Contract**: `npm run dev -- --port 4351`, run states 1–14 with `--html`; stop dev; `npm run build`; `npm run preview -- --port 4351`, run state 15; stop preview. Run `literals.mjs`. Commit the harness and the baseline before touching `src/`.

### Success Criteria:

#### Automated Verification:

- All 15 states captured into `baseline/before/` with no `FAIL` line, from the unmodified tree (`git diff --quiet -- src` before the capture)
- `signin-invalid-credentials.txt` contains "Nieprawidłowy adres e-mail lub hasło." and `signin-raw-query.txt` contains "Coś poszło nie tak. Spróbuj ponownie." and not "Invalid login credentials"
- `confirm-email-dev.txt` contains "Rejestracja zakończona" and `confirm-email-prod.txt` contains "Sprawdź swoją skrzynkę e-mail"
- `baseline/literals-before.txt` exists and contains every `pendingText`, placeholder and `aria-label` string of the auth components (spot-check: "Logowanie...", "Tworzenie konta...", "Wpisz hasło ponownie", "Pokaż hasło")
- No synthetic `capture-*@example.com` account remains in the local database (query via the local PostgREST admin API with the local service-role key)
- Lint passes: `npm run lint`

**Implementation Note**: In this unattended run, do not pause between phases; manual rows stay unticked and go under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 2: Auth screens and shared auth components

### Overview

Sign-in, sign-up and confirm-email in the approved design with every state, built from the shared auth components restyled on tokens.

### Changes Required:

#### 1. Field

**File**: `src/components/auth/FormField.tsx`

**Intent**: The design's field (`.field`, `.dz-in`, `.err` in `prototype/dashboard.css`) with the error tied to its input, without breaking the profile form.

**Contract**: Same props; add optional `disabled?: boolean` (renders `readOnly` + `aria-disabled="true"` and the disabled look; default `false`). Uses the shared `Input` from `@/components/ui/input` with call-site classes (no edit to `input.tsx`). Label 15 px semibold `text-foreground`, `gap-1.5` stack. Input: `min-h-12`, 17 px, `rounded-md`, `border-input`, `bg-card`, `text-foreground`, `placeholder:text-muted-foreground`, `hover:border-foreground`, full-strength focus outline (`focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring`), `aria-invalid:border-2 aria-invalid:border-destructive`, disabled look (`bg-muted text-muted-foreground border-dashed cursor-not-allowed`) when `disabled`. Leading icon stays (required prop), `text-muted-foreground`, `aria-hidden`. When `error` is set: `aria-invalid="true"` and `aria-describedby="<id>-error"`; the error `<p id="<id>-error">` is `text-destructive`, 15 px semibold, with a 20 px `CircleAlert` (`aria-hidden`). When a `hint` is shown it keeps its current place. Left padding `pl-10` for the leading icon; `pr-12` when `endContent` is present.

#### 2. Password toggle

**File**: `src/components/auth/PasswordToggle.tsx`

**Intent**: A 44 px target in the design's `.pw button` style, same accessible name.

**Contract**: Props add optional `disabled?: boolean` and `controls?: string` (`aria-controls`). Same `aria-label` strings; add `aria-pressed={visible}`. At least 44×44 px, `rounded-md`, icon `text-primary`, `hover:bg-secondary`, full-strength focus outline, disabled `text-muted-foreground cursor-not-allowed`. No visible text added.

#### 3. Server error

**File**: `src/components/auth/ServerError.tsx`

**Intent**: The design's error notice (`.dz-notice.bad`), same message.

**Contract**: Renders `Alert variant="destructive"` with the message inside `AlertDescription` (text in `text-card-foreground`); `role="alert"` kept (Alert default). Returns `null` without a message, as today. `ServerError` is also used by S-25's `ProfileForm.tsx` and `DeleteAccountForm.tsx` (the irreversible-deletion form): keep the single `message` prop and the destructive treatment so that error stays unmistakable there; do not touch those files.

#### 4. Submit button

**File**: `src/components/auth/SubmitButton.tsx`

**Intent**: The design's primary button with a working loading state.

**Contract**: Props add optional `pending?: boolean`; effective pending = `pending || useFormStatus().pending`. `Button` with `size="touch"`, `variant="default"`, `w-full`; no colour overrides (the `touch` size already carries the disabled and focus treatment). Pending: `disabled`, `aria-busy="true"`, spinner in token colours (`border-current/30 border-t-current` or a lucide `LoaderCircle` with `animate-spin motion-reduce:animate-none`, `aria-hidden`), then the existing `pendingText`. Icon and children unchanged otherwise.

#### 5. Sign-in and sign-up forms

**File**: `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx`

**Intent**: Wire the loading state and the field ids; keep validation, messages and order.

**Contract**: The server error stays inside the form after the fields, fed from the same `serverError` source as today; no new field tie is invented for server messages. Add `submitting` state set to `true` in `handleSubmit` only when `validate()` passes (no `preventDefault` then); pass `pending={submitting}` to `SubmitButton`, `disabled={submitting}` to each `FormField` and `PasswordToggle`, `controls` = the field id to each toggle. A `useEffect` adds a `pageshow` listener that resets `submitting` when `event.persisted`. Form spacing via `grid gap-4`. The password hint keeps its text and condition, styled `text-muted-foreground` 15 px with an id the field references through `aria-describedby` when shown (only if `FormField` can do this additively; otherwise leave as is). `MIN_PASSWORD_LENGTH = 6` and every `ERROR_MESSAGES` use unchanged (`errors.test.ts:165-169`).

#### 6. Auth pages

**File**: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/auth/confirm-email.astro`

**Intent**: The design's narrow page (`.page.narrow`, `.card-pad`) on the warm background, following the OS theme.

**Contract**: Each passes `colorScheme="system"` to `Layout`. No `bg-cosmic` and no palette classes. Page: `min-h-screen bg-background text-foreground font-sans`, content `max-w-[440px] mx-auto px-4 pt-6 md:pt-14 pb-12 grid gap-5`. h1 24 px bold `text-foreground` (no gradient). The form sits in `Card` (`rounded-xl`, `p-5`, `gap-4`, 1 px `border-border`, no shadow). The "Nie masz konta? / Masz już konto?" paragraph is centred `text-foreground`, the link `font-semibold text-primary hover:text-foreground underline-offset-4 hover:underline` with `inline-flex min-h-11 items-center` and the focus outline. `errorMessage()` stays in signin/signup. Confirm-email: emoji in an `aria-hidden` wrapper, heading as h1, description in `Card`, the link styled as a `touch`-size primary button (`buttonVariants({ size: "touch" })` + `w-full`) — same text, `href` and order. Island directive stays `client:load`.

### Success Criteria:

#### Automated Verification:

- Auth states 4–13 diff empty against `before/`: run `capture.mjs --only=…` into `baseline/after/` on dev, then `diff` per file
- Field wiring unit test passes: `npx vitest run src/components/auth` — new `src/components/auth/FormField.test.ts` (a `.ts` file, because `vitest.config.ts` only includes `src/**/*.test.ts`: build elements with `createElement`, no JSX) renders `FormField` with `react-dom/server` and asserts `aria-invalid="true"`, `aria-describedby` equal to the error element's id and the error text with an error; no `aria-invalid` and no `aria-describedby` to a missing id without one; `SubmitButton` with `pending` renders `disabled` and the `pendingText`
- `ProfileForm.tsx` still type-checks unchanged: `npx astro check` (and `git diff --quiet -- src/components/profile`)
- Full unit suite passes, including `errors.test.ts` and the dashboard colour gate: `npm test`
- Lint passes: `npm run lint`
- Build passes (dev server stopped): `npm run build`
- One-off colour scan over `src/pages/auth/*.astro` and `src/components/auth/*.tsx` with `findHardCodedColors` from `src/lib/color-scan.ts` finds nothing (script output recorded in `decisions.md`; the gate's file list is not changed)
- Sign-in still works end to end: `BASE_URL=http://localhost:4351 npm run smoke` passes against dev

#### Manual Verification:

- At 360 px and desktop, light and dark: sign-in and sign-up match the prototype (`Dozelia Screens.html#c=login|register&s=<n>&t=<light|dark>&w=<360|1120>`) in hierarchy and styling for default, field errors, server error, loading and password shown; confirm-email for both variants
- Hover and focus-visible visible on fields, password toggles, submit buttons and links; tab order follows the DOM
- Submitting empty forms shows each message under its field and a screen reader announces it with the field; submitting a valid form shows the disabled button with the pending text; browser back restores an enabled form
- Every control is at least 44 px (password toggle, links, buttons)

**Implementation Note**: In this unattended run, do not pause; manual rows stay unticked and go under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 3: Home page, Topbar, Banner and the final proof

### Overview

The home page and its notices in the approved design, then the full after-capture and checks.

### Changes Required:

#### 1. Banner

**File**: `src/components/Banner.astro`

**Intent**: The design's notices (`.dz-notice.info/.bad/.warn`) with an icon, same props, roles and slot.

**Contract**: Same `variant` prop and `role` mapping. Drop the scoped `color-mix` CSS for token utility classes: a contained box (`rounded-lg`, 1 px border, `px-4 py-3.5`, 15 px text, grid with an icon column, `text-left`). `info`: `bg-card text-card-foreground border-info`, lucide `Info` in `text-info`. `error`: `bg-card text-card-foreground border-destructive`, `CircleAlert` in `text-destructive`. `warning`: `bg-warning text-warning-foreground border-warning-foreground`, `TriangleAlert` in `currentColor` (fixes S-23 F3). Icons 22 px, `aria-hidden`, rendered by `Banner.astro` itself in their own grid cell; the slot sits in the text cell. Slotted links keep `underline font-semibold` in `currentColor` with a focus outline. Must keep passing the dashboard gate and its warning guard (Banner is in `DASHBOARD_FILES`). Layout's missing-config banner: wrap placement only if needed through `Banner` itself (max width, margin); `Layout.astro` body markup unchanged.

#### 2. Topbar

**File**: `src/components/Topbar.astro`

**Intent**: The design's logged-out bar (`.hdr`, `.hdr-in.out`) without a brand mark, same words and order; the signed-in variant in the same style.

**Contract**: Full-width `bg-card` bar with a 1 px `border-b border-border`, inner `max-w-[1120px] mx-auto px-4 min-h-[60px] flex flex-wrap items-center justify-between gap-3`. Status text ("Nie jesteś zalogowany" / the email) `text-muted-foreground` 15 px, email with `break-all`. Logged-out links: "Zaloguj się" outline, "Załóż konto" filled, both `buttonVariants` with a small-touch look (`min-h-11 px-3.5 text-base font-medium`, full-strength focus outline), outline hover `hover:bg-secondary hover:text-secondary-foreground`. Signed-in: "Panel" as a nav-style link (`min-h-11`, `rounded-md`, `hover:bg-secondary`), "Wyloguj się" as an outline button of the same size. DOM order and texts unchanged.

#### 3. Welcome and home page

**File**: `src/components/Welcome.astro`, `src/pages/index.astro`

**Intent**: The design's home (`.hero`, `.lead`, `.cta`, `.feat`) on the warm background.

**Contract**: `index.astro` passes `colorScheme="system"`; the deleted `Banner` stays before `Welcome`, wrapped in the page's content width (`max-w-[1000px] mx-auto px-4 pt-6`). `Welcome.astro`: remove `bg-cosmic`, the orbs and the inline star-field style; page `min-h-screen bg-background text-foreground`. `Topbar` first (bar spans the full width), then `main` `max-w-[1000px] mx-auto px-4 md:px-8 py-6 md:py-10 grid gap-5`. Hero: left-aligned grid `gap-5`; h1 "Dozelia" 36 px bold `text-foreground` (no gradient); the description as the lead (20 px, `leading-normal`, `max-w-[34ch]`, `text-foreground`); CTA grid `gap-2 max-w-[420px]`, two columns from about 520 px: "Zaloguj się" `outline` + `touch`, "Załóż konto" `default` + `touch` (same DOM order, hrefs and texts; outline hover `hover:bg-secondary hover:text-secondary-foreground`). Feature cards: `Card` (`p-5`, `gap-2`, `rounded-xl`, no shadow) in a grid, three columns from `md`; the inline SVGs become lucide icons in `text-primary`, 24 px, `aria-hidden` (`NotebookPen`/`CalendarDays`/`TrendingDown` or similar; decorative); h3 18 px semibold, description `text-muted-foreground` 15 px. Empty state: none (static page).

#### 4. After capture and proofs

**File**: `context/changes/redesign-entry-screens/baseline/after/*.txt`, `baseline/literals-after.txt` (new)

**Intent**: Prove the wording is unchanged everywhere and the safety-relevant notices are visible.

**Contract**: Dev on 4351: states 1–14 with `--html`; stop dev; `npm run build`; preview on 4351: state 15; stop preview. `literals.mjs` into `literals-after.txt`. `diff -r baseline/before baseline/after` (txt files) must be empty and `diff baseline/literals-before.txt baseline/literals-after.txt` must be empty; any literal moved between lines of the same file is fine because the snapshot is sorted.

### Success Criteria:

#### Automated Verification:

- Text and attribute diff is empty for all 15 states: `diff -r context/changes/redesign-entry-screens/baseline/before context/changes/redesign-entry-screens/baseline/after` (ignoring `.html`)
- Literal snapshot is identical: `diff context/changes/redesign-entry-screens/baseline/literals-before.txt context/changes/redesign-entry-screens/baseline/literals-after.txt`
- In the saved HTML, "Twoje konto zostało usunięte." in `home-deleted` and every server error message in states 5–9 and 11–13 is present and not inside an element with `hidden`, `sr-only` or `aria-hidden`, and each server error sits inside the `<form>` after the fields (script over the saved HTML)
- No `bg-cosmic` use in owned files and `@utility bg-cosmic` still in `global.css`: `grep -rn "bg-cosmic" src/pages/index.astro src/pages/auth src/components/auth src/components/Welcome.astro src/components/Topbar.astro src/components/Banner.astro src/layouts` finds nothing, and `grep -n "@utility bg-cosmic" src/styles/global.css` finds it
- One-off colour scan over every owned file (`index.astro`, `auth/*.astro`, `components/auth/*.tsx`, `Welcome.astro`, `Topbar.astro`, `Banner.astro`, `Layout.astro`) with `findHardCodedColors` finds nothing, and no `style=` attribute with a colour remains (evidence in `decisions.md`)
- No `text-warning` and no warning tint in owned files: `grep -rnE "text-warning([^-]|$)|warning/[0-9]" <owned files>` finds nothing
- Dashboard colour gate passes and is not widened: `npx vitest run src/lib/color-scan.repo.test.ts` and `git diff --quiet master -- src/lib/color-scan.repo.test.ts`
- Only owned files changed in `src/`: `git diff --name-only master -- src` lists nothing outside `src/pages/index.astro`, `src/pages/auth/`, `src/components/auth/`, `src/components/{Welcome,Topbar,Banner}.astro`, `src/layouts/Layout.astro`, `src/components/ui/` (existing files edited only additively, if at all); `src/styles/global.css` unchanged
- Interactive elements in the saved HTML of every state carry a minimum-size class of at least 44 px (script listing every `a`, `button` and `input` without `min-h-11`, `min-h-12`, `size-11` or larger; inline links inside a `Banner` sentence are the allowed exception)
- Full unit suite passes: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Smoke test passes against dev: `BASE_URL=http://localhost:4351 npm run smoke`
- Dev and preview servers on 4351 are stopped at the end (`curl -s -o /dev/null -w "%{http_code}" http://localhost:4351/` fails to connect)

#### Manual Verification:

- At 360 px and desktop, light and dark, the home page matches the prototype (`Dozelia Screens.html#c=home&s=<0|1>&…`) for signed out and account deleted, and the signed-in Topbar is legible and fits at 360 px with a long email
- Hover and focus-visible visible on Topbar controls, CTAs and the notice link; tab order follows the DOM
- With the OS in dark mode, the entry screens load dark with no light flash; in light mode, light
- The missing-config `Banner` (Supabase env unset) shows as an error notice with icon, text and link unchanged

**Implementation Note**: In this unattended run, do not pause; manual rows stay unticked and go under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Testing Strategy

### Unit Tests:

- New `src/components/auth/FormField.test.ts` (`createElement`, no JSX; server render with `react-dom/server`, no DOM library): error wiring (`aria-invalid`, `aria-describedby` → existing id, message text), no wiring without an error, `disabled` → `readOnly` + `aria-disabled`, `SubmitButton` pending → `disabled` + `pendingText`.
- Existing `errors.test.ts` keeps pinning every catalogue message, the `errorMessage` use on both auth pages and `MIN_PASSWORD_LENGTH`; `color-scan.repo.test.ts` keeps the dashboard gate (including `Banner.astro` and `Layout.astro`) and the warning guard.

### Integration Tests:

- `capture.mjs` before/after over 15 states (dev and preview) against the local Supabase; `literals.mjs` before/after over the owned source.
- Script checks over saved HTML: notices present and not hidden; 44 px minimum-size classes.
- `npm run smoke` against dev: sign-up, sign-in errors in Polish, sign-out, account deletion redirect.

### Manual Testing Steps:

1. `npm run dev -- --port 4351`; open `/`, `/?deleted=1`, `/auth/signin`, `/auth/signin?error=invalid_credentials`, `/auth/signup`, `/auth/signup?error=email_taken`, `/auth/confirm-email`, and `/` signed in with a synthetic account.
2. Check each at 360 px and desktop, with the browser's emulated `prefers-color-scheme` light and dark.
3. Submit empty forms, a short password, mismatched passwords; tab through every control; hover each; toggle password visibility; submit a valid form and use browser back.
4. `npm run preview -- --port 4351` for the production confirm-email variant. Stop the server afterwards.

## Performance Considerations

No new dependency. Removing the blurred orbs and star field lowers paint cost on the home page. Islands stay `client:load` as today.

## Migration Notes

No data or API change. Rollback is a revert of the slice's commits.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-24, MS-02, MS-04)
- Approved design: `context/design/ui-redesign/README.md`, `tokens.md`, `prototype/Dozelia Screens.html`, `prototype/screens2.jsx` (`Auth`, `Confirm`, `Home`), `prototype/screens1.jsx` (`Field`, `Banner`), `prototype/app.jsx` (`Header`), `prototype/dashboard.css` (`.page`, `.field`, `.dz-in`, `.err`, `.pw`, `.dz-btn`, `.dz-notice`, `.hero`, `.lead`, `.cta`, `.feat`, `.hdr`)
- Pattern: `context/archive/2026-10-11-dashboard-redesign/` (plan, decisions, impl-review, `baseline/capture.mjs`)
- Decisions: `context/changes/redesign-entry-screens/decisions.md`
- Lessons applied: "Pin required clinical disclaimer wording…" (wording stays in `errors.ts`, pinned by `errors.test.ts`), "List every unverifiable manual row…" (`context/foundation/lessons.md`)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline harness and "before" capture

#### Automated

- [x] 1.1 All 15 states captured into `baseline/before/` from the unmodified tree — 0a03578
- [x] 1.2 Sign-in error states contain the catalogue text and hide raw query text — 0a03578
- [x] 1.3 Both confirm-email variants captured (dev and preview) — 0a03578
- [x] 1.4 `baseline/literals-before.txt` contains the client-only strings — 0a03578
- [x] 1.5 No synthetic capture account remains in the local database — 0a03578
- [x] 1.6 Lint passes: `npm run lint` — 0a03578

### Phase 2: Auth screens and shared auth components

#### Automated

- [x] 2.1 Auth states 4–13 diff empty against `before/` — 631f88f
- [x] 2.2 Field wiring unit test passes: `npx vitest run src/components/auth` — 631f88f
- [x] 2.3 `ProfileForm.tsx` still type-checks unchanged: `npx astro check` — 631f88f
- [x] 2.4 Full unit suite passes: `npm test` — 631f88f
- [x] 2.5 Lint passes: `npm run lint` — 631f88f
- [x] 2.6 Build passes: `npm run build` — 631f88f
- [x] 2.7 One-off colour scan over the auth pages and components finds nothing — 631f88f
- [x] 2.8 Smoke test passes against dev: `npm run smoke` — 631f88f

#### Manual

- [ ] 2.9 Sign-in, sign-up and confirm-email match the prototype at 360 px and desktop, light and dark, in every listed state
- [ ] 2.10 Hover and focus-visible visible on every auth control; tab order follows the DOM
- [ ] 2.11 Field errors shown and announced with their field; loading state visible; back restores an enabled form
- [ ] 2.12 Every auth control is at least 44 px

### Phase 3: Home page, Topbar, Banner and the final proof

#### Automated

- [x] 3.1 Text and attribute diff is empty for all 15 states — 3dbbb18
- [x] 3.2 Literal snapshot is identical — 3dbbb18
- [x] 3.3 Deleted notice and server errors present and not hidden in saved HTML — 3dbbb18
- [x] 3.4 No `bg-cosmic` use in owned files; utility still defined
- [x] 3.5 One-off colour scan over every owned file finds nothing — 3dbbb18
- [x] 3.6 No `text-warning` and no warning tint in owned files — 3dbbb18
- [x] 3.7 Dashboard colour gate passes and is not widened
- [x] 3.8 Only owned files changed in `src/`; `global.css` unchanged
- [x] 3.9 Interactive elements carry a minimum-size class of at least 44 px — 3dbbb18
- [x] 3.10 Full unit suite passes: `npm test` — 3dbbb18
- [x] 3.11 Lint passes: `npm run lint` — 3dbbb18
- [x] 3.12 Type check passes: `npx astro check` — 3dbbb18
- [x] 3.13 Build passes: `npm run build` — 3dbbb18
- [x] 3.14 Smoke test passes against dev: `npm run smoke` — 3dbbb18
- [x] 3.15 Dev and preview servers on 4351 are stopped

#### Manual

- [ ] 3.16 Home page matches the prototype at 360 px and desktop, light and dark; signed-in Topbar fits at 360 px
- [ ] 3.17 Hover and focus-visible visible on Topbar, CTAs and notice link; tab order follows the DOM
- [ ] 3.18 Entry screens follow the OS theme with no light flash
- [ ] 3.19 Missing-config Banner shows as an error notice with icon, text and link unchanged
