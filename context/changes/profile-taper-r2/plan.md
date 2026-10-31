# Profile, account deletion and tapering plan in the round 2 design — Implementation Plan

## Overview

Roadmap slice S-52 (milestone redesign-round-2, PRD refs MS-06, MS-07). `/profile` (profile form and the account-deletion "Strefa niebezpieczna") and `/taper` (tapering plan) are aligned with the round-2 design (`context/design/redesign-round-2/prototype/r2-screens.jsx`, `r2.css`, `dashboard.css`) and the page rhythm S-49 introduced, inside the S-46 shell. Content is unchanged: the typed "DELETE" confirmation, its disabled gate and field-error wording, `/api/account/delete`, `TAPER_DISCLAIMER`, the taper ladders and the pl-PL decimal comma all stay. Wording is frozen and proved with a before/after text capture, as in S-46 and S-49.

## Current State Analysis

- Both pages were restyled to round 1 by S-25 (`context/archive/2026-10-11-redesign-profile-and-taper/`) and moved into `AppShell` by S-46. They already match most of round 2: 720 px column, card padding 20, 48 px controls, bordered checkbox rows (`ProfileForm.tsx:16-19`), the danger zone with a 2 px destructive border (`profile.astro:57-69`), the schedule table with a muted header and a bold primary "Zakończ" row (`taper.astro:100-136`).
- The desktop h1 step (1.75rem from 860 px) is applied by the shell to every page (`AppShell.astro:127`, `shell:[&_h1]:text-[1.75rem]`); no page change is needed for it.
- `<main>` on both pages is `grid … gap-5 px-4 py-6 md:px-8 md:py-10` (`profile.astro:46`, `taper.astro:46`); S-49 pages use `@container … flex flex-col gap-5 …` (`summary.astro:92`).
- Round-2 deltas left: the danger zone sits 12 px further from the profile card (`dashboard.css:860`, `.danger-zone { margin-top: 12px }`); section titles are 1.25rem (already `text-xl`); the prototype's tapering back link is hidden in round 2 (`r2.css:42`) and the app already has none.
- Deletion: `DeleteAccountForm.tsx` keeps `CONFIRM_TEXT = "DELETE"` and disables the submit while `value !== CONFIRM_TEXT || pending` (`DeleteAccountForm.tsx:8,66`); the server redirects with `delete_error=<code>` (`src/pages/api/account/delete.ts:19-39`), rendered by `FieldError` under the field. `confirm_delete` and `account_delete_failed` are pinned (`src/lib/errors.test.ts:48`); the client gate is not.
- Taper: `TAPER_DISCLAIMER` is pinned (`src/lib/services/taper.test.ts:6-12`) and rendered as `Alert variant="warning" role="note"` (`taper.astro:49-53`); doses render with `formatPlDecimal` (`taper.astro:89,124`). The busy script disables only the submit button and restores it on `pageshow` (`taper.astro:153-169`).
- Lookups: `profile.astro:25-29` and `taper.astro:27` destructure only `{ data }`; a failed lookup silently shows an empty form / no preselected drug.
- `src/components/EmptyState.astro` is not on this branch (S-48 unmerged) and neither screen needs an empty state (README: the tapering empty state was removed).

## Desired End State

- `/profile` and `/taper` use the S-49 page rhythm (`@container`, flex column, same padding and gap) at 720 px.
- `/profile`: profile card, then the danger zone with the extra 12 px separation; the DELETE gate, field error and button behave exactly as before.
- `/taper`: disclaimer, form card, schedule table as today; no back link; doses with a decimal comma.
- A repo test pins the slice's invariants (DELETE gate, disclaimer from the constant, `formatPlDecimal` for doses, no back link, no prototype-only text, busy script never disables the selects).
- Both lookups log their error code and message on failure; fallbacks unchanged.
- `<main>` and `<body>` text of every captured state is identical before and after.

### Key Discoveries:

- Prototype disables the taper selects and profile inputs while busy (`r2-screens.jsx:18,21,54`); disabled controls are not submitted, so copying that would drop `drug`/`dose` from the GET and fields from the profile POST.
- The prototype puts the protein consent statement inside the checkbox label (`r2-screens.jsx:62`); the app keeps it in a separate `<p>` linked by `aria-describedby` (`ProfileForm.tsx:174-178`). Kept as is (same text, shorter accessible name).
- The prototype's delete flow (`r2-screens.jsx:70-75`) is the same single-step typed confirmation the app has; the README's copy table confirms the two-button confirm and "Usuwanie konta..." are gone.
- `.single()` on `profiles` returns error code `PGRST116` when no row exists; that case is the expected "new profile" fallback and should not be logged as a failure.

## What We're NOT Doing

- Any change to `AppShell.astro`, `src/lib/navigation.ts`, shell tokens or `global.css`.
- Any change to `/api/account/delete`, `/api/profile`, `DeleteAccountForm`'s gate, `CONFIRM_TEXT`, error codes or wording.
- Any change to `TAPER_DISCLAIMER`, `TAPER_LADDERS_MG`, `parseTaperDose`/`parseTaperDrug`, `taperScheduleFor` or dose formatting.
- The prototype's client-side validation on the tapering form, its empty-schedule box, the back link, the prototype's input-disabling while busy, and moving the consent statement into the label.
- Adding or depending on `EmptyState.astro` (S-48, not on this branch).
- Sign-in, sign-up, confirm-email and home (S-53).

## Implementation Approach

Capture "before" text on untouched source first. Then apply the small class changes to both pages, add the lookup logging and a repo test, capture "after" and diff. Tokens only, `cn()` for any variant + override merge (lessons), lucide icons `aria-hidden`.

## Phase 1: Baseline capture

### Overview

Record the text of every state this slice touches from unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/profile-taper-r2/baseline/capture.mjs` (new, adapted from `context/archive/2026-10-31-summary-share-r2/baseline/capture.mjs`)

**Intent**: Reuse the S-46/S-49 harness (local-only `BASE_URL` guard, synthetic accounts deleted via `/api/account/delete`, `<main>`/`<body>` text with e-mail masked) for this slice's states.

**Contract**: `BASE_URL=http://localhost:4361 node context/changes/profile-taper-r2/baseline/capture.mjs <out-dir> [--html]`. States:

- `profile-empty` (new account, no profile data), `profile` (after POST `/api/profile` with weight `82.5`, goal `75`, one exclusion, protein opt-out on), `profile-success` (`/profile?success=1`), `profile-error` (`/profile?error=save_failed`);
- `profile-delete-confirm` (POST `/api/account/delete` with `confirm=delete`, follow the redirect to `/profile?delete_error=…`), `profile-delete-failed` (`/profile?delete_error=account_delete_failed`);
- `taper` (no dose, no params), `taper-latest` (a logged Mounjaro dose, no params → preselected drug), `taper-drug` (`?drug=wegovy`), `taper-selected` (`?drug=mounjaro&dose=7.5`), `taper-decimal` (`?drug=wegovy&dose=1.7`), `taper-bad` (`?drug=xyz&dose=9`).
  If clock-dependent lines appear, adapt the archive's `restrip.mjs` beside the harness (same lint scope). Implementer checks the exact form field names of `/api/profile`, `/api/doses` and `/api/account/delete` in `src/pages/api/`. The harness records each delete response's location (the final `confirm=DELETE` delete must redirect to `/?deleted=1`).

#### 2. Before capture

**File**: `context/changes/profile-taper-r2/baseline/before/` (generated)

**Intent**: Run the harness against a dev server on port 4361 from unmodified `src/`, with `.dev.vars` holding local keys only (create from `npx supabase status` if missing; never print key values).

**Contract**: one `.main.txt` and `.page.txt` per state (plus `--html` copies); capture date (Europe/Warsaw) and `git status --short src/` (empty) recorded in `decisions.md`.

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 12 states from unmodified source (`git status --short src/` empty at capture time)
- Every synthetic account deleted (harness exit code 0, each delete redirects to `/?deleted=1`)
- `npm run lint` passes for the new `.mjs`

#### Manual Verification:

- (none)

---

## Phase 2: Profile and tapering pages

### Overview

Apply the round-2 page rhythm and the danger-zone spacing, add lookup logging and a repo test that pins the slice's invariants.

### Changes Required:

#### 1. Page rhythm

**File**: `src/pages/profile.astro`, `src/pages/taper.astro`

**Intent**: Give both pages the S-49 `<main>` so the remaining screens read as one family with `/summary`.

**Contract**: `<main class="@container mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-6 md:px-8 md:py-10">`; children and their order unchanged; the outer `bg-background … text-[17px]` wrapper unchanged.

#### 2. Danger zone

**File**: `src/pages/profile.astro`

**Intent**: Separate the destructive section from the profile card as in the prototype (`.danger-zone { margin-top: 12px }`).

**Contract**: add `mt-3` to the `<section aria-labelledby="danger-zone-heading">`; border, heading, icon and `DeleteAccountForm` unchanged. `DeleteAccountForm.tsx` is not edited.

#### 3. Lookup logging

**File**: `src/pages/profile.astro`, `src/pages/taper.astro`

**Intent**: Follow lessons.md "Log the error of every lookup whose null result changes behaviour" without changing what the user sees. Both fallbacks are deliberate and feed no clinical figure.

**Contract**: destructure `error`; on `profiles` log `code` and `message` unless `code === "PGRST116"` (no row yet); on `latestDoseQuery` log any error. Use the repo's existing form `console.error(`${Astro.url.pathname} <what> lookup failed`, { code, message })` (`timeline.astro:29`). Fallback behaviour unchanged.

#### 4. Repo test

**File**: `src/lib/profile-taper.repo.test.ts` (new, pattern of `summary.repo.test.ts`)

**Intent**: Pin in source what this slice must not break.

**Contract**: reads `DeleteAccountForm.tsx`, `profile.astro`, `taper.astro`. Asserts: `CONFIRM_TEXT = "DELETE"` and the submit `disabled={value !== CONFIRM_TEXT || pending}`; `taper.astro` renders `TAPER_DISCLAIMER.heading` and `.body` and formats every `mg` value through `formatPlDecimal` (every line of `taper.astro` containing `mg }`-style output or the literal ` mg` also contains `formatPlDecimal`; no `.toFixed`/`String(` on a dose); the taper script never sets `disabled` on a `select` (the `<script>` block contains no `select` query and no `.disabled =` outside the `button[type='submit']` loop); neither page contains "Wróć do panelu" or `href="/dashboard"` back links; neither page contains prototype-only strings ("Brak harmonogramu", "Wybierz lek.", "Usuwanie konta"); both `<main>` carry `@container`.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new `profile-taper.repo.test.ts`
- `npm run lint` and `npx astro check` pass
- `npm run build` passes
- Colour scan and copy scan stay green with no new allow-list entry
- `/taper?drug=mounjaro&dose=7.5` HTML (curl on port 4361, signed-in synthetic account) contains "7,5 mg" and the `TAPER_DISCLAIMER` heading, and no "7.5 mg"
- POST `/api/account/delete` with `confirm=delete` still redirects to `/profile?delete_error=confirm_delete`; with `confirm=DELETE` it redirects to `/?deleted=1` and the account can no longer sign in

#### Manual Verification:

- `/profile` at 360 px and ≥ 1200 px, light and dark: profile card, then the danger zone with visible extra space; no horizontal overflow
- "Usuń moje konto" stays disabled (muted, dashed) until exactly "DELETE" is typed ("delete" or "DELETE " keep it disabled); a server-side error shows under the field with the existing wording
- `/taper` at 360 px and ≥ 1200 px, light and dark: disclaimer, form card, schedule table; "Pokaż harmonogram" shows the busy skeleton and Back restores the enabled button

**Implementation Note**: After automated verification passes, list the manual rows under NEEDS HUMAN CHECK in `decisions.md` with exact steps and continue (unattended run).

---

## Phase 3: Wording proof

### Overview

Capture "after", diff against "before", run all gates.

### Changes Required:

#### 1. After capture and diff

**File**: `context/changes/profile-taper-r2/baseline/after/` (generated)

**Intent**: Same harness, same port; diff every `.main.txt` and `.page.txt` against `before/`.

**Contract**: `diff -r before after` restricted to `.txt` is empty; any clock-dependent line is recorded in `decisions.md` with the exact lines.

### Success Criteria:

#### Automated Verification:

- `<main>` and `<body>` text identical before and after for all 12 states
- `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass
- `npm run smoke` passes against the dev server on port 4361 (`BASE_URL=http://localhost:4361`)
- `git diff master -- src/pages/api src/lib/services/taper.ts src/lib/errors.ts src/components/profile/DeleteAccountForm.tsx src/layouts src/lib/navigation.ts src/styles` is empty

#### Manual Verification:

- Prototype comparison (`Dozelia Round 2.html#c=profile` and `#c=taper`) against the running app at 360 px and desktop, light and dark

---

## Testing Strategy

### Unit Tests:

- `profile-taper.repo.test.ts`: DELETE gate, disclaimer from the constant, `formatPlDecimal` for doses, no select-disabling, no back links, no prototype-only text, `@container` rhythm.
- Existing pins stay: `errors.test.ts` (`confirm_delete`, `account_delete_failed`), `taper.test.ts` (`TAPER_DISCLAIMER`, ladders).

### Integration Tests:

- Capture harness before/after over 12 states (wording proof).
- curl checks of the taper decimal comma and the delete redirects.
- `npm run smoke` (auth flow, account deletion).

### Manual Testing Steps:

1. `npm run dev -- --port 4361`, sign up on local Supabase, save a profile, open `/profile` at 360 px and ≥ 1200 px.
2. Type "delete", then "DELETE" in the confirmation field; watch the button state.
3. Log a Mounjaro dose, open `/taper`, pick 7,5 mg, submit; use Back.

## Performance Considerations

None: class changes, two log lines and a test.

## Migration Notes

None.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-52)
- Prototype: `context/design/redesign-round-2/prototype/r2-screens.jsx:1-79`, `r2.css:42-52`, `dashboard.css:721-866` (`.page`, `.sched`, `.chk`, `.danger-zone`)
- Design notes: `context/design/redesign-round-2/README.md`, `tokens.md`; `context/foundation/design-brief-redesign.md`
- Wording-proof pattern: `context/archive/2026-10-31-app-shell-navigation/`, `context/archive/2026-10-31-summary-share-r2/`
- Round-1 restyle: `context/archive/2026-10-11-redesign-profile-and-taper/`
- Lessons: `context/foundation/lessons.md` (lookup logging, pl-PL decimals, NEEDS HUMAN CHECK, wording-frozen follow-ups, cn() merging)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 12 states from unmodified source (`git status --short src/` empty at capture time) — 19ba553
- [x] 1.2 Every synthetic account deleted (harness exit code 0, each delete redirects to `/?deleted=1`) — 19ba553
- [x] 1.3 `npm run lint` passes for the new `.mjs` — 19ba553

### Phase 2: Profile and tapering pages

#### Automated

- [x] 2.1 `npm test` passes, including the new `profile-taper.repo.test.ts` — a4fbd5b
- [x] 2.2 `npm run lint` and `npx astro check` pass — a4fbd5b
- [x] 2.3 `npm run build` passes — a4fbd5b
- [x] 2.4 Colour scan and copy scan stay green with no new allow-list entry — a4fbd5b
- [x] 2.5 `/taper?drug=mounjaro&dose=7.5` HTML contains "7,5 mg" and the disclaimer heading, and no "7.5 mg" — a4fbd5b
- [x] 2.6 Delete with `confirm=delete` redirects to `confirm_delete`; with `DELETE` to `/?deleted=1` and sign-in fails — a4fbd5b

#### Manual

- [ ] 2.7 `/profile` at 360 px and ≥ 1200 px, light and dark: card, then danger zone with extra space; no overflow
- [ ] 2.8 "Usuń moje konto" disabled until exactly "DELETE"; server error under the field with existing wording
- [ ] 2.9 `/taper` at 360 px and ≥ 1200 px, light and dark: disclaimer, form, table; busy skeleton; Back restores button

### Phase 3: Wording proof

#### Automated

- [x] 3.1 `<main>` and `<body>` text identical before and after for all 12 states — a4fbd5b
- [x] 3.2 `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass — a4fbd5b
- [x] 3.3 `npm run smoke` passes against port 4361
- [x] 3.4 No diff against master in API routes, taper service, errors, `DeleteAccountForm`, layouts, navigation, styles — a4fbd5b

#### Manual

- [ ] 3.5 Prototype comparison of profile and taper at 360 px and desktop, light and dark
