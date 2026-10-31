# Shared navigation shell and new tokens (S-46) Implementation Plan

## Overview

Roadmap slice S-46 (milestone M-12 redesign-round-2, PRD refs MS-01, MS-07). Every signed-in page gets one shared navigation shell from the round-2 design (`context/design/redesign-round-2/`): on a phone a header with the brand and a "Menu" button plus a 64 px bottom bar with four destinations; from 860 px a left side nav with all six destinations, the e-mail and "Wyloguj się". The dashboard's link row and the "Wróć do panelu" back links go, so no page shows two navigations. The slice also adds the new tokens `--elevation` and `--text-caption`, the h1 step to 1.75rem from 860 px, and the Tailwind scan fix. Wording is frozen: a before/after text capture proves that nothing in page content changed except the removed back links and link row.

## Current State Analysis

- No shared navigation. `src/layouts/Layout.astro` renders only `<head>`, the config banners and `<slot />`. Each page wraps itself in `div.bg-background.min-h-screen > main`.
- Dashboard link row: `src/pages/dashboard.astro:412-432` — "Edytuj profil", "Plan zakończenia terapii", `WEIGHT_LOG_COPY.heading`, `SUMMARY_COPY.heading`, `TIMELINE_COPY.heading`, then a "Wyloguj się" form (`/api/auth/signout`). `NAV_LINK` constant at `dashboard.astro:152` is used only there.
- "Wróć do panelu" back links (with `ArrowLeft` and a page-local `BACK` class constant): `weight.astro:41-44`, `timeline.astro:73-76` (`TIMELINE_COPY.back`), `summary.astro:93-96` (`SUMMARY_COPY.back`, `print:hidden`), `profile.astro:75-78`, `taper.astro:135-138`. `TIMELINE_COPY.back` and `SUMMARY_COPY.back` live in `src/lib/errors.ts:122,255`; `errors.test.ts:386` pins one of them.
- `/summary/share` (created-link page, `src/pages/summary/share.astro:67-88`) is signed-in and has "Wróć do podsumowania" (`SHARE_COPY.back`) — not a dashboard back link.
- Protected routes: `src/middleware.ts:5` — `/dashboard`, `/profile`, `/taper`, `/weight`, `/summary`, `/timeline` (prefix match). Public: `/`, `/auth/*`, `/shared/<token>`.
- `src/components/Topbar.astro` is used only by `Welcome.astro` (home). It is not the signed-in shell and stays untouched (S-53 restyles home).
- Page titles (= nav labels): "Panel" (`dashboard.astro:171`, literal), `WEIGHT_LOG_COPY.heading` "Dziennik wagi", `TIMELINE_COPY.heading` "Oś czasu", `SUMMARY_COPY.heading` "Podsumowanie dla lekarza", "Profil" (`profile.astro:51`, literal), "Plan zakończenia terapii" (`taper.astro:49`, literal).
- Tokens: `src/styles/global.css` already has `--sidebar*` (light/dark) mapped in `@theme inline`; `--elevation` and `--text-caption` are missing; there is no `@source` directive. h1 is `text-2xl` per page.
- Icons: `lucide-react` is already rendered statically inside `.astro` pages (`ArrowLeft` in `weight.astro:11`).
- Gates: `src/lib/copy-scan.repo.test.ts` (English markers; "Menu" and "Główna nawigacja" contain none), `src/lib/color-scan.repo.test.ts` (token-only colours, walks `src/`), `chart-tokens.repo.test.ts` (pattern for token presence tests).
- Prior wording-proof harness: `context/archive/2026-10-11-redesign-profile-and-taper/baseline/capture.mjs` (synthetic accounts on local Supabase, strips tags, deletes the account via `/api/account/delete`). `eslint.config.js` lints `context/changes/*/baseline/*.mjs`.

## Desired End State

- Signed in, every page under `/dashboard`, `/weight`, `/timeline`, `/summary` (incl. `/summary/share`), `/profile`, `/taper` renders the shell: phone header (brand + "Menu"), menu panel with six links + e-mail + "Wyloguj się" (native `<details>` disclosure, so it opens without JavaScript; the script only adds Escape-to-close and focus return), bottom bar with Panel / Dziennik wagi / Oś czasu / Podsumowanie dla lekarza; from 860 px only the side nav. The current destination carries `aria-current="page"`, the sidebar accent and a 3 px primary bar (side nav, panel) or a top bar plus primary colour and bold (bottom bar).
- `/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email`, `/shared/<token>` render no shell (no "Główna nawigacja" landmark).
- No "Wróć do panelu" text and no dashboard link row anywhere.
- `global.css` has `--elevation` (both themes, mapped to `shadow-elevation`), `--text-caption` (`text-caption`), and `@source not "../../context";`.
- `<main>` text of every captured state is identical before and after, except the lines the plan names as removed.

### Key Discoveries:

- Prototype shell: `context/design/redesign-round-2/prototype/r2-core.jsx:25-38` (structure), `r2.css:53-205, 763-768` (styles); labels in `R2_NAV` are the full page titles.
- Arbitrary descendant variants (`[&_h1]:`) beat the page's own `text-2xl` by specificity — the h1 step can live in the shell without editing each h1.
- Lesson "Merge shared variant classes with overrides through cn()": the shell's sign-out and Menu buttons combine `buttonVariants()` with overrides — use `cn()` only, never `class:list` arrays (Topbar's pattern at `Topbar.astro:7-13`, but pass the `cn()` result as a plain string).
- Lesson "Fix pre-existing wording-rule violations in a wording change": anything found must become a FOLLOW-UP, not a fix.

## What We're NOT Doing

- No restyle of page content (dashboard hierarchy S-47, weight/timeline S-48, summary/share S-49/S-50, shared/print S-51, profile/taper S-52, home/auth S-53).
- No change to `Topbar.astro`, `Welcome.astro`, the auth pages or `/shared/[token]` beyond verifying they stay shell-free.
- No chart token changes (`--chart-line`, `--chart-grid`, `--chart-axis` belong to S-48).
- No "Kopiuj link" (S-50), no `.paper` print scope (S-51).
- No change to middleware, API routes, auth or data.
- No new wording other than "Menu" and "Główna nawigacja"; no short tab labels.

## Implementation Approach

Capture the "before" text first on untouched source. Then add tokens, a small navigation module (destinations, current-page rule, the two new strings) with unit tests, and the `AppShell.astro` layout. Finally move the seven signed-in pages onto `AppShell`, delete the back links and the link row, capture "after", and diff.

## Critical Implementation Details

- **Capture before editing**: Phase 1 runs before any `src/` edit (verify with `git status`). Local Supabase only (127.0.0.1:54321; never hosted credentials; never `supabase start/stop/reset` if another slice shares it — start it only if not running). The dev server needs `SUPABASE_SERVICE_ROLE_KEY` (check by name only) so synthetic accounts are deleted; otherwise reply `SLICE BLOCKED: permission needed: SUPABASE_SERVICE_ROLE_KEY for local capture`.
- **One `<main>` per page**: the shell must not add a `<main>`; pages keep theirs. The diff extracts `<main>…</main>` text, so the shell's strings never pollute the wording proof.
- **Menu panel UX (progressive enhancement)**: a native `<details>` whose `<summary>` is the Menu button; the panel is its content, so it follows the button in DOM order (Tab moves into it) and opens/closes without JavaScript — all six destinations stay reachable on a phone with JS off. JS only adds: Escape (on the header or panel) removes `open` and returns focus to the `<summary>`; focus is not trapped. No `aria-expanded`/`hidden` wiring (the native element exposes its state). The Menu/X icon swap is CSS-only (`group-open:` variants). At 860 px+ the whole header is `display:none`, so an open panel disappears with it.
- **Page wrappers**: each page's `div.bg-background.min-h-screen` would sit under the phone header and make every page taller than the viewport. In Phase 3 drop only `min-h-screen` from that wrapper (a layout class, not wording); the shell column owns the minimum height.
- **Print**: header, side nav and bottom bar are `print:hidden` (summary is printed).
- **Bottom bar**: `sticky bottom-0` inside the shell column, 64 px items, labels may wrap (`text-balance`, `text-caption`, weight 600) — the full titles "Podsumowanie dla lekarza" and "Dziennik wagi" must wrap to two lines at 360 px without overflow.

## Phase 1: Baseline capture

### Overview

Record the "before" text of every page this slice touches, on unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/app-shell-navigation/baseline/capture.mjs` (new, adapted from `context/archive/2026-10-11-redesign-profile-and-taper/baseline/capture.mjs`)

**Intent**: Reproducible wording proof for the shell change.

**Contract**: `BASE_URL=http://localhost:<port> node context/changes/app-shell-navigation/baseline/capture.mjs <out-dir> [--html]`; refuses a non-local `BASE_URL`. Per state: fresh synthetic account `capture-<timestamp>-<n>@example.com`, setup through the app's API routes, fetch the page, delete the account via `/api/account/delete`. Outputs per state: `<state>.main.txt` (text of `<main>` only: drop `<script>`/`<style>`, strip tags, decode entities, collapse whitespace into one line per block element, e-mail → `<EMAIL>`, share URL/token → `<TOKEN>`, dates kept) and `<state>.page.txt` (same over `<body>`). States: `dashboard-empty`, `dashboard-with-dose` (profile weight + one dose), `weight`, `timeline`, `summary`, `summary-share-created` (POST `/summary/share`), `profile`, `taper`, `taper-selected` (`?drug=…&dose=…`), plus signed-out `home`, `signin`, `signup`, `confirm-email`, and `shared` (`/shared/<token>` from the created link, fetched without cookies).

#### 2. Before capture

**File**: `context/changes/app-shell-navigation/baseline/before/` (generated)

**Intent**: The reference for Phase 3.

**Contract**: one `.main.txt` and one `.page.txt` per state; the capture date (Europe/Warsaw) recorded in `decisions.md`.

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 14 states from unmodified source (`git status --short src/` empty at capture time)
- Every synthetic account deleted (each delete returned a redirect to `/`)
- `npm run lint` passes (harness linted)

**Implementation Note**: Phase 1 has no manual rows.

---

## Phase 2: Tokens, navigation module and AppShell

### Overview

Add the tokens and the scan fix, the navigation data with tests, and the shell layout — not yet used by any page.

### Changes Required:

#### 1. Tokens and scan fix

**File**: `src/styles/global.css`

**Intent**: The round-2 shell tokens and stop Tailwind scanning `context/`.

**Contract**: `@source not "../../context";` right after the `@import`s. `--elevation: 0 1px 3px oklch(0.22 0.025 205 / 0.12)` in `:root`, `--elevation: 0 1px 3px oklch(0 0 0 / 0.45)` in `.dark`; `--shadow-elevation: var(--elevation);` in `@theme inline`; `--text-caption: 0.8125rem;` in `@theme` (yields `text-caption`); a theme breakpoint `--breakpoint-shell: 53.75rem` (860 px) in `@theme` so the shell uses `shell:` variants.

#### 2. Token presence test

**File**: `src/lib/shell-tokens.repo.test.ts` (new, pattern of `chart-tokens.repo.test.ts`)

**Intent**: Pin the new tokens and the scan fix.

**Contract**: asserts `--elevation:` in both `:root` and `.dark`, `--shadow-elevation: var(--elevation);` in `@theme inline`, `--text-caption:` and `--breakpoint-shell:` in `@theme`, and the exact line `@source not "../../context";`.

#### 3. Navigation module

**File**: `src/lib/navigation.ts` (new)

**Intent**: One source for destinations, labels and the current-page rule.

**Contract**: `APP_NAV` — readonly array of `{ href, label, tab: boolean }` in order Panel `/dashboard` (tab), `WEIGHT_LOG_COPY.heading` `/weight` (tab), `TIMELINE_COPY.heading` `/timeline` (tab), `SUMMARY_COPY.heading` `/summary` (tab), "Profil" `/profile`, "Plan zakończenia terapii" `/taper`. `SHELL_COPY = { menu: "Menu", navLabel: "Główna nawigacja" } as const`. `isCurrentPath(pathname, href): boolean` — true for `pathname === href` or `pathname.startsWith(href + "/")`. Add `navigation.ts` to the copy-scan scope regex in `copy-scan.repo.test.ts` so its strings are scanned.

#### 4. Navigation tests

**File**: `src/lib/navigation.test.ts` (new)

**Intent**: Pin labels to page titles and the current-page rule.

**Contract**: labels equal `["Panel", "Dziennik wagi", "Oś czasu", "Podsumowanie dla lekarza", "Profil", "Plan zakończenia terapii"]`; the tab subset is the first four; `SHELL_COPY` pinned; `isCurrentPath` cases: `/summary` and `/summary/share` → summary current; `/summaryx` not; `/dashboard` → only Panel; `/` → none.

#### 5. Shell layout

**File**: `src/layouts/AppShell.astro` (new)

**Intent**: The signed-in shell from the prototype, built from tokens and `ui/` button variants.

**Contract**: Props `{ title: string; privateLink?: boolean }`; renders `<Layout title colorScheme="system" privateLink>` with: (a) phone `<header>` (hidden from `shell:`): brand "Dozelia" linking to `/dashboard`, a `<details class="group">` whose `<summary>` is the Menu button (button-variant styling via `cn()`, `list-none`, lucide `Menu`/`X` icon swapped with `group-open:` classes + `SHELL_COPY.menu`), panel `<div>` as the details content positioned under the header with `bg-popover`, `rounded-xl`, `shadow-elevation`, containing `<nav aria-label={SHELL_COPY.navLabel}>` with all six links, the e-mail (`Astro.locals.user?.email`, `text-muted-foreground`, `break-all`) and the sign-out form; (b) desktop `<aside>` (shown from `shell:`, 248 px, `bg-sidebar`, `border-sidebar-border`, sticky full height): brand, `<nav aria-label>` with six links, e-mail and sign-out at the foot; (c) content column with `<slot />` and the h1 rule `shell:[&_h1]:text-[1.75rem]`; (d) bottom `<nav aria-label>` (hidden from `shell:`), `sticky bottom-0`, four tab links. Links: lucide icons (LayoutDashboard, Scale, ListOrdered, FileText, User, CalendarRange — decorative, `aria-hidden`), `aria-current="page"` from `isCurrentPath(Astro.url.pathname, href)`; list links 48 px, current = `bg-sidebar-accent text-sidebar-accent-foreground font-bold shadow-[inset_3px_0_0_var(--primary)]`; tabs 64 px, `text-caption font-semibold text-muted-foreground`, current = `text-primary shadow-[inset_0_3px_0_var(--primary)]`; visible focus ring matching the repo's `FOCUS` classes. Sign-out: `POST /api/auth/signout`, button "Wyloguj się" with `cn(buttonVariants({ variant: "outline" }), …)`. All shell parts `print:hidden`. A small bundled `<script>` is enhancement only: Escape closes the open `<details>` and focuses its `<summary>`. Without JavaScript the menu still opens and closes natively.

### Success Criteria:

#### Automated Verification:

- New unit and repo tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`

**Implementation Note**: The shell is not yet used, so there is no manual row in this phase.

---

## Phase 3: Move signed-in pages into the shell

### Overview

Use `AppShell` on every signed-in page, remove the back links and the dashboard link row, add a repo test that keeps it that way, capture "after" and diff.

### Changes Required:

#### 1. Signed-in pages

**Files**: `src/pages/dashboard.astro`, `weight.astro`, `timeline.astro`, `summary.astro`, `summary/share.astro`, `profile.astro`, `taper.astro`

**Intent**: One shell, no second navigation.

**Contract**: replace `Layout` with `AppShell` (same `title`; `privateLink` kept on `summary/share.astro`; `colorScheme` is set by the shell). Remove `min-h-screen` from each page's outer wrapper `div`. Delete the "Wróć do panelu" anchors and their now-unused `BACK` constants and `ArrowLeft` imports; delete the dashboard's link-row `div` and the sign-out form after it (`dashboard.astro:412-432`) and the unused `NAV_LINK`. Keep `SHARE_COPY.back` on `/summary/share`. No other markup or class change in page content (the wrapper `min-h-screen` removal is the only class change).

#### 2. Dead copy

**Files**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: Remove copy that is no longer rendered.

**Contract**: drop `back` from `TIMELINE_COPY` and `SUMMARY_COPY` and the matching test pin.

#### 3. Shell coverage test

**File**: `src/lib/app-shell.repo.test.ts` (new)

**Intent**: Keep every signed-in page in the shell and the public pages out of it.

**Contract**: walks `src/pages/**/*.astro` (excluding `api/`); every file whose route starts with an `APP_NAV` href imports `@/layouts/AppShell.astro` and not `@/layouts/Layout.astro`; `index.astro`, `auth/*`, `shared/*` do not import `AppShell`; no file under `src/` contains "Wróć do panelu".

#### 4. After capture and diff

**File**: `context/changes/app-shell-navigation/baseline/after/` (generated)

**Intent**: Wording proof.

**Contract**: same harness, same states. Expected `main.txt` diff: only the removed "Wróć do panelu" lines (weight, timeline, summary, profile, taper) and the dashboard link row + its "Wyloguj się" (both dashboard states). Any other difference is a defect. `page.txt` of `home`, `signin`, `signup`, `confirm-email`, `shared` identical before/after; `page.txt` of signed-in states additionally contains the shell strings (six titles, "Menu", e-mail, "Wyloguj się").

### Success Criteria:

#### Automated Verification:

- All tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- `<main>` text diff before/after shows only the removed back links and the dashboard link row with its sign-out button
- Public pages (home, sign-in, sign-up, confirm-email, shared) full-page text identical before/after and contain no "Główna nawigacja"
- Every signed-in state's HTML has exactly three `aria-label="Główna nawigacja"` navs and one `aria-current="page"` link per nav pointing at the right destination (summary for `/summary/share`)
- The signed-in HTML contains the phone panel `<nav>` with all six hrefs inside a `<details>` without any `hidden` attribute on it, so the six destinations are reachable with JavaScript off
- Page wrappers no longer carry `min-h-screen` (`grep -rn min-h-screen src/pages` finds none in the seven signed-in pages)
- `npm run smoke` passes against the dev server

#### Manual Verification:

- At 360 px: header with brand and Menu, bottom bar with four full-title labels wrapping without overflow, current tab marked by bar and bold colour; content not hidden behind the bar
- Menu opens the panel with six links, e-mail and "Wyloguj się" (also with JavaScript disabled); Escape closes it and focus returns to Menu; Tab order is sensible; page is not taller than the viewport when its content is short
- From 860 px: side nav only, current page with sidebar accent and 3 px bar, h1 at 1.75rem; light and dark
- Summary print preview shows no navigation
- Native-speaker read of "Menu" and "Główna nawigacja"

**Implementation Note**: Browser-only rows stay unticked and go under NEEDS HUMAN CHECK in `decisions.md` with exact steps (lesson "List every unverifiable manual row").

---

## Testing Strategy

### Unit Tests:

- `navigation.test.ts`: labels, tab subset, `SHELL_COPY`, `isCurrentPath` edge cases (sub-path, prefix look-alike, root).
- `shell-tokens.repo.test.ts`: tokens in both themes, mappings, scan fix line.
- `app-shell.repo.test.ts`: shell on signed-in pages only, no "Wróć do panelu".
- Existing copy-scan and colour-scan gates stay green and now cover `AppShell.astro` and `navigation.ts`.

### Integration Tests:

- `capture.mjs` before/after over 14 states (wording proof), plus HTML checks for nav landmarks and `aria-current`.
- `npm run smoke` (sign-up → dashboard → sign-out → delete still work through the new sign-out form).

### Manual Testing Steps:

1. `npm run dev`, sign up a synthetic account on local Supabase.
2. At 360 px visit each of the seven signed-in pages; open/close Menu with mouse, keyboard and Escape; check the bottom bar.
3. At ≥ 860 px repeat in light and dark; print preview on `/summary`.
4. Visit `/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` and a shared link: no navigation.

## Performance Considerations

One small bundled script (Escape handling only); no hydration. No extra data queries (the e-mail comes from `Astro.locals.user`).

## Migration Notes

None (no data or API change). Rollback = revert the commits.

## References

- Roadmap: `context/foundation/roadmap.md` (S-46)
- Design: `context/design/redesign-round-2/README.md`, `tokens.md` (Navigation), `prototype/r2-core.jsx`, `prototype/r2.css`; `context/foundation/design-brief-redesign.md`
- Lessons: `context/foundation/lessons.md` (cn() overrides, NEEDS HUMAN CHECK, wording-frozen slices)
- Pattern followed: `context/archive/2026-10-11-redesign-profile-and-taper/` (capture harness, decisions, reviews)
- Decisions: `context/changes/app-shell-navigation/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 14 states from unmodified source (`git status --short src/` empty at capture time) — 564525b
- [x] 1.2 Every synthetic account deleted (each delete returned a redirect to `/`) — 564525b
- [x] 1.3 `npm run lint` passes (harness linted) — 564525b

### Phase 2: Tokens, navigation module and AppShell

#### Automated

- [x] 2.1 New unit and repo tests pass: `npm test` — 22bae93
- [x] 2.2 Lint passes: `npm run lint` — 22bae93
- [x] 2.3 Type check passes: `npx astro check` — 22bae93
- [x] 2.4 Build passes: `npm run build` — 22bae93

### Phase 3: Move signed-in pages into the shell

#### Automated

- [x] 3.1 All tests pass: `npm test` — 6e69dbe
- [x] 3.2 Lint passes: `npm run lint` — 6e69dbe
- [x] 3.3 Type check passes: `npx astro check` — 6e69dbe
- [x] 3.4 Build passes: `npm run build` — 6e69dbe
- [x] 3.5 `<main>` text diff before/after shows only the removed back links and the dashboard link row with its sign-out button — 6e69dbe
- [x] 3.6 Public pages (home, sign-in, sign-up, confirm-email, shared) full-page text identical before/after and contain no "Główna nawigacja" — 6e69dbe
- [x] 3.7 Every signed-in state's HTML has exactly three `aria-label="Główna nawigacja"` navs and one `aria-current="page"` link per nav pointing at the right destination (summary for `/summary/share`) — 6e69dbe
- [x] 3.8 The signed-in HTML contains the phone panel `<nav>` with all six hrefs inside a `<details>` without any `hidden` attribute on it, so the six destinations are reachable with JavaScript off
- [x] 3.9 Page wrappers no longer carry `min-h-screen` (`grep -rn min-h-screen src/pages` finds none in the seven signed-in pages) — 6e69dbe
- [x] 3.10 `npm run smoke` passes against the dev server — 6e69dbe

#### Manual

- [ ] 3.11 At 360 px: header with brand and Menu, bottom bar with four full-title labels wrapping without overflow, current tab marked by bar and bold colour; content not hidden behind the bar
- [ ] 3.12 Menu opens the panel with six links, e-mail and "Wyloguj się" (also with JavaScript disabled); Escape closes it and focus returns to Menu; Tab order is sensible; page is not taller than the viewport when its content is short
- [ ] 3.13 From 860 px: side nav only, current page with sidebar accent and 3 px bar, h1 at 1.75rem; light and dark
- [ ] 3.14 Summary print preview shows no navigation
- [ ] 3.15 Native-speaker read of "Menu" and "Główna nawigacja"
