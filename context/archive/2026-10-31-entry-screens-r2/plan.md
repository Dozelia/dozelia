# Entry screens in the round 2 design Implementation Plan

## Overview

Roadmap slice S-53 (`entry-screens-r2`, PRD refs MS-06, MS-07): the sign-in, sign-up, confirm-email and home pages move to the round 2 design. They show only the "Dozelia" brand (home also keeps "Zaloguj się" and "Załóż konto") and never the signed-in navigation. The confirm-email emoji becomes an icon. All other wording, form attributes, field errors and the missing-config notice stay byte-identical, proven by a before/after text capture.

## Current State Analysis

- The four pages already carry the round-1 design (S-23 `redesign-entry-screens`, archived `context/archive/2026-10-11-redesign-entry-screens/`): narrow 440 px column, card, 1.5rem h1 (`src/pages/auth/signin.astro:10-26`, `signup.astro:10-26`, `confirm-email.astro:25-39`), and the home hero plus three feature cards (`src/components/Welcome.astro`).
- The auth pages have no header at all, so they show no brand. The prototype gives them a centred brand bar (`context/design/redesign-round-2/prototype/r2-core.jsx:22`, chrome `min` in `Dozelia Round 2.html:30-32`).
- Home renders `Topbar.astro` (signed-out: "Nie jesteś zalogowany" + "Zaloguj się" + "Załóż konto"; signed-in: e-mail + "Panel" + "Wyloguj się"), but no brand. The prototype adds the brand at the left of that bar (`r2-core.jsx:23`, chrome `out`).
- `confirm-email.astro:11,17` renders "✅" / "📧" in an `aria-hidden` div; the prototype uses `check` / `mail` icons in the primary colour, 44 px (`r2-screens.jsx:119`). These are the only emoji in `src/`.
- The "Informacja" label the roadmap Unknown mentions exists only in the round-1 prototype (`prototype/screens2.jsx:44`). The app's home already renders "Twoje konto zostało usunięte." in a label-less `Banner` (`src/pages/index.astro:10`, `src/components/Banner.astro`). Nothing to remove; the capture pins it.
- S-46 put the seven signed-in pages in `src/layouts/AppShell.astro`; `src/lib/app-shell.repo.test.ts:43-49` already asserts home, auth and shared pages do not import the shell.
- The missing-config notice comes from `src/lib/config-status.ts` and is rendered by `src/layouts/Layout.astro:43-56` for every page. Neither file changes.
- The forms (`src/components/auth/SignInForm.tsx`, `SignUpForm.tsx`, `FormField.tsx`, `PasswordToggle.tsx`, `ServerError.tsx`) already match the prototype's fields, labels, placeholders, hint and toggle names; they are not touched.

## Desired End State

- `/auth/signin`, `/auth/signup`, `/auth/confirm-email`: a header bar (card background, bottom border) with the centred "Dozelia" brand linking to `/`, above the unchanged page content. No navigation, no e-mail, no sign-out.
- `/`: the existing Topbar now starts with the "Dozelia" brand linking to `/`, followed by the existing text and buttons.
- `/auth/confirm-email`: a lucide `Mail` icon (production) or `CircleCheck` (dev auto-confirmed) in `text-primary`, 44 px, `aria-hidden`, instead of the emoji.
- `<main>` text of every captured state is identical before and after, except the removed emoji line on confirm-email. Full-page text differs only by the added "Dozelia" brand line(s).
- `npm test`, `npm run lint`, `npx astro check`, `npm run build` green; the colour and copy scans cover the new components; a new repo test guards brand-only chrome and no emoji.

### Key Discoveries:

- Brand styling to reuse: `AppShell.astro:51` `brand = cn("text-primary rounded-md text-xl font-bold tracking-tight", FOCUS)`, `FOCUS` at `AppShell.astro:31-32`. Copy the classes; do not import from or edit the shell.
- Topbar's merged-variant pattern (`cn(buttonVariants(...), control, ...)`, `Topbar.astro:7-14`) follows the lesson "Merge shared variant classes with overrides through cn()".
- Capture harness to adapt: `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs` (local-only guard, synthetic accounts deleted via `/api/account/delete`, `<main>` and `<body>` text per state).
- `confirm-email.astro:7` picks the variant from `import.meta.env.DEV`, so `npm run dev` shows only the auto-confirmed variant; the production variant needs `npm run build && npm run preview`.
- Error query codes render through `errorMessage()` (`src/lib/errors.ts:195`); `?error=invalid_credentials` gives a deterministic server-error state.

## What We're NOT Doing

- No change to `src/pages/api/auth/*`, `src/middleware.ts`, `src/layouts/AppShell.astro`, `src/layouts/Layout.astro`, `src/lib/navigation.ts`, `src/lib/config-status.ts`, `src/components/Banner.astro`, `src/styles/global.css` or any token.
- No change to the React auth forms (fields, icons, server-error position, attributes, validation).
- No brand mark (the prototype's ringed dot): the real app's shell brand is text only.
- No disabling of home CTAs when Supabase is unconfigured, no moving of the missing-config notice (FOLLOW-UPs in `decisions.md`).
- No change to the signed-in branch of `Topbar.astro` (e-mail, "Panel", "Wyloguj się").
- No new strings: "Dozelia" is the existing app name (home h1, shell brand).
- `/shared/[token]` is S-51's; untouched.

## Implementation Approach

Capture first from unmodified `src/`, then add one small `Brand.astro` and one `AuthHeader.astro`, place them on the three auth pages and in `Topbar.astro`, swap the emoji for lucide icons, add a repo test, and capture again. Diff the two captures to prove wording is frozen.

## Critical Implementation Details

- **Debug & observability** — capture the "before" state from a clean `src/` (`git status --short src/` empty) before any edit. Run dev and preview only on port 4371 against the shared local Supabase (127.0.0.1:54321); never start, stop or reset it. If `.dev.vars` is missing, create it from `npx supabase status -o env` (SUPABASE_URL, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY) without printing values. The harness must delete every synthetic account it creates.

## Phase 1: Baseline capture

### Overview

Adapt the S-46 capture harness to the public states and record the "before" text.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/entry-screens-r2/baseline/capture.mjs`

**Intent**: Copy the S-46 harness and reduce its states to the public pages this slice touches, so before/after can be diffed.

**Contract**: Usage `BASE_URL=http://localhost:4371 node capture.mjs <out-dir> [--html] [--only <state>]`. States: `home` (`/`, anonymous), `home-deleted` (`/?deleted=1`, anonymous), `home-signed-in` (`/`, signed-in synthetic account), `signin` (`/auth/signin`), `signin-error` (`/auth/signin?error=invalid_credentials`), `signup` (`/auth/signup`), `signup-error` (`/auth/signup?error=email_taken`), `confirm-email` (`/auth/confirm-email`). Keeps the local-only `BASE_URL` guard, e-mail masking and account deletion. Writes `<state>.main.txt` and `<state>.page.txt`.

#### 2. Before capture

**File**: `context/changes/entry-screens-r2/baseline/before/`, `context/changes/entry-screens-r2/baseline/before-prod/`

**Intent**: Record all eight states from `npm run dev -- --port 4371`, then `confirm-email` alone from `npm run build && npm run preview -- --port 4371` (production variant) into `before-prod/`.

**Contract**: Text files only (plus `--html` copies for the HTML checks in Phase 3).

### Success Criteria:

#### Automated Verification:

- `git status --short src/` is empty when the before capture runs
- Harness captures all eight dev states and the preview `confirm-email` state with exit code 0, and every synthetic account is deleted (log shows `delete … ok`)
- `before/home-deleted.main.txt` contains "Twoje konto zostało usunięte." and no "Informacja"

---

## Phase 2: Brand header and confirm-email icon

### Overview

Add the brand to the four entry screens and replace the emoji.

### Changes Required:

#### 1. Brand link

**File**: `src/components/Brand.astro` (new)

**Intent**: One place for the public "Dozelia" brand link so the auth header and Topbar look the same as the shell brand.

**Contract**: Renders `<a href="/">Dozelia</a>` with the shell's brand classes (`text-primary rounded-md text-xl font-bold tracking-tight` + the focus-visible outline set from `AppShell.astro:31-32`), merged with an optional `class` prop through `cn()`. Min 44 px tall touch target (`inline-flex min-h-11 items-center`).

#### 2. Auth header

**File**: `src/components/AuthHeader.astro` (new)

**Intent**: The brand-only header bar for sign-in, sign-up and confirm-email (prototype chrome `min`).

**Contract**: `<header class="bg-card border-border flex min-h-16 items-center justify-center border-b px-4">` containing `<Brand />`. No nav landmark, no other content.

#### 3. Auth pages

**Files**: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/auth/confirm-email.astro`

**Intent**: Render `<AuthHeader />` as the first child of the page wrapper, before `<main>`. Everything inside `<main>` stays as is (except the icon below).

**Contract**: `Layout` import and props unchanged; `<main>` markup unchanged except confirm-email's icon.

#### 4. Confirm-email icon

**File**: `src/pages/auth/confirm-email.astro`

**Intent**: Replace the emoji with an icon (README wording table: no emoji as UI).

**Contract**: The `content` object's `emoji` key becomes `Icon` (`CircleCheck` for the dev variant, `Mail` for production, from `lucide-react`); rendered as `<Icon aria-hidden="true" className="text-primary size-11" />` where the emoji div was. Heading, description and link text untouched.

#### 5. Home header

**File**: `src/components/Topbar.astro`

**Intent**: Add the brand at the left of the existing bar (prototype chrome `out`) and make the bar a `<header>` landmark.

**Contract**: Outer `div` becomes `<header>`; the inner flex row (keeps `flex-wrap`, `justify-between`) now holds two children: `<Brand />` and a new wrapper `<div class="ml-auto flex flex-wrap items-center gap-3">` that contains the existing signed-out (or signed-in) content unchanged. The wrapper keeps the text and buttons grouped at the right (as in the prototype) instead of `justify-between` spreading three items. Existing text and button classes are untouched.

#### 6. Repo test

**File**: `src/lib/entry-screens.repo.test.ts` (new)

**Intent**: Guard the slice outcome against regressions.

**Contract**: (a) `src/pages/auth/signin.astro`, `signup.astro`, `confirm-email.astro` import `@/components/AuthHeader.astro`; `src/components/Topbar.astro` imports `@/components/Brand.astro`. (b) None of those files nor `Welcome.astro` / `src/pages/index.astro` imports `@/lib/navigation` or contains "Główna nawigacja". (c) No `.astro` or `.tsx` file under `src/` (found by walking the tree) contains a character matching `/\p{Extended_Pictographic}/u`.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new `entry-screens.repo.test.ts`, `app-shell.repo.test.ts`, the colour scan and the copy scan
- `npm run lint` passes
- `npx astro check` passes with no new errors
- `npm run build` passes
- `git diff --stat <base> -- src/pages/api src/middleware.ts src/layouts src/lib/navigation.ts src/lib/config-status.ts src/components/Banner.astro src/components/auth src/styles` is empty, where `<base>` is the commit the slice branched from (`ee4107f`; `master` is behind this branch, so a diff against it is never empty)

---

## Phase 3: After capture and proof

### Overview

Capture again with the same harness and prove that only the intended text changed.

### Changes Required:

#### 1. After capture

**File**: `context/changes/entry-screens-r2/baseline/after/`, `context/changes/entry-screens-r2/baseline/after-prod/`

**Intent**: Same commands as Phase 1 on the changed `src/`, with `--html`.

**Contract**: Same file names as `before/` and `before-prod/`.

#### 2. Evidence

**File**: `context/changes/entry-screens-r2/decisions.md`

**Intent**: Record each diff result and command as evidence for the Progress rows, and list the browser-only rows under NEEDS HUMAN CHECK with exact steps.

**Contract**: One line per ticked row, as in the S-46 decisions.

### Success Criteria:

#### Automated Verification:

- `diff -r before after` over `*.main.txt`: no differences except, in `confirm-email.main.txt`, the removed emoji line ("✅"); same for `before-prod`/`after-prod` with "📧"
- `diff` over `*.page.txt`: only added "Dozelia" brand lines (one per state; `home*` gain it in the Topbar)
- Saved HTML: every state has exactly one `<header>` containing an `<a href="/">` with text "Dozelia"; zero `aria-label="Główna nawigacja"`; zero `/api/auth/signout` forms on anonymous states; `home-signed-in` keeps its existing "Wyloguj się" form
- Saved HTML of `signin`/`signup`: `<form method="POST" action="/api/auth/…">` and every `<input>` tag (name, type, placeholder, aria attributes) identical to the `before` HTML
- `confirm-email.html` and `after-prod/confirm-email.html` contain an `aria-hidden="true"` `<svg>` with `lucide-circle-check` / `lucide-mail` class and no emoji
- `npm run smoke` with `BASE_URL=http://localhost:4371` passes (sign-up, sign-in, sign-out, account deletion)

#### Manual Verification:

- At 360 px and at desktop width, light and dark: auth pages show the centred "Dozelia" bar with no other navigation; home shows "Dozelia" at the left of the Topbar, with text and buttons wrapping without horizontal overflow
- Confirm-email icon is visibly primary-coloured, 44 px, placed above the heading like the prototype; keyboard focus on the brand link shows the focus outline
- With Supabase unconfigured, the missing-config notice ("Supabase nie jest skonfigurowany — funkcje uwierzytelniania są wyłączone.") still appears unchanged on home and auth pages

---

## Testing Strategy

### Unit Tests:

- `src/lib/entry-screens.repo.test.ts`: brand-only chrome on entry screens; no emoji anywhere under `src/` in `.astro`/`.tsx`.
- Existing scans (`color-scan.repo.test.ts`, `copy-scan.test.ts`, `app-shell.repo.test.ts`) must stay green and automatically cover `Brand.astro` and `AuthHeader.astro`.

### Integration Tests:

- Before/after capture (Phase 1 and 3) against local Supabase on port 4371.
- `npm run smoke` for the auth flows.

### Manual Testing Steps:

1. `npm run dev -- --port 4371`; open `/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` at 360 px and ≥ 860 px, in light and dark OS themes.
2. Tab from the top of each page: the brand link is the first focus stop and shows the outline.
3. Sign in, open `/`: Topbar shows "Dozelia", the e-mail, "Panel" and "Wyloguj się", no shell navigation.

## Performance Considerations

None; static markup and one icon.

## Migration Notes

None.

## References

- Roadmap: `context/foundation/roadmap.md` (S-53)
- Design: `context/design/redesign-round-2/README.md`, `context/design/redesign-round-2/prototype/r2-screens.jsx:87-136`, `r2-core.jsx:19-23`, `Dozelia Round 2.html:30-33`
- Brief: `context/foundation/design-brief-redesign.md`
- Prior proof pattern: `context/archive/2026-10-31-app-shell-navigation/` (plan, decisions, `baseline/capture.mjs`)
- Round 1 of these screens: `context/archive/2026-10-11-redesign-entry-screens/`
- Lessons: `context/foundation/lessons.md` ("Merge shared variant classes with overrides through cn()", "List every unverifiable manual row … under NEEDS HUMAN CHECK", "Fix pre-existing wording-rule violations in a wording change, not in a wording-frozen slice")
- Decisions: `context/changes/entry-screens-r2/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 `git status --short src/` is empty when the before capture runs — e2bdb24
- [x] 1.2 Harness captures all eight dev states and the preview `confirm-email` state with exit code 0, and every synthetic account is deleted — e2bdb24
- [x] 1.3 `before/home-deleted.main.txt` contains "Twoje konto zostało usunięte." and no "Informacja" — e2bdb24

### Phase 2: Brand header and confirm-email icon

#### Automated

- [x] 2.1 `npm test` passes, including the new `entry-screens.repo.test.ts`, `app-shell.repo.test.ts`, the colour scan and the copy scan — 67c6628
- [x] 2.2 `npm run lint` passes — 67c6628
- [x] 2.3 `npx astro check` passes with no new errors — 67c6628
- [x] 2.4 `npm run build` passes — 67c6628
- [x] 2.5 `git diff --stat ee4107f` over API routes, middleware, layouts, navigation, config-status, Banner, auth components and styles is empty — 67c6628

### Phase 3: After capture and proof

#### Automated

- [x] 3.1 `<main>` text diff: no differences except the removed emoji line on confirm-email (dev and prod)
- [x] 3.2 Full-page text diff: only added "Dozelia" brand lines
- [x] 3.3 Saved HTML: one brand `<header>` per state, no "Główna nawigacja", no sign-out form on anonymous states, signed-in home keeps "Wyloguj się"
- [x] 3.4 Saved HTML of sign-in/sign-up: form action and every `<input>` tag identical to before
- [x] 3.5 Confirm-email HTML (dev and prod) has the aria-hidden lucide icon and no emoji
- [x] 3.6 `npm run smoke` on port 4371 passes

#### Manual

- [ ] 3.7 At 360 px and desktop, light and dark: brand-only auth header, home Topbar with brand, no overflow
- [ ] 3.8 Confirm-email icon primary, 44 px, aligned like the prototype; brand link focus outline visible
- [ ] 3.9 Missing-config notice unchanged on home and auth pages with Supabase unconfigured
