# Shared doctor page and print view in the new design — Implementation Plan

## Overview

Roadmap slice S-51 (milestone redesign-round-2, PRD refs MS-05, MS-07). The public `/shared/[token]` page moves to the round-2 design (`context/design/redesign-round-2/prototype/r2-shared.jsx`, `r2.css` `.sh`, `.sh-meta`, `.kvl`), and printing the summary (from `/summary` or `/shared/[token]`) produces the round-2 paper sheet (`r2-summary.jsx` `R2Print`, `r2.css` `.paper`, `@media print`, `@page`): dark on white whatever the theme, mid-grey rules, sections as plain blocks under a ruled heading, the disclaimer as a bordered note, no screen chrome. Privacy behaviour of the shared page is untouched: `noindex`, `Cache-Control: no-store`, no-referrer, the rate limit, no name/e-mail/navigation, one neutral page for not-found and expired, and the too-many-requests and service-unavailable states. Wording is frozen and proved with a before/after text capture as in S-46/S-49. Builds on S-49's `SummarySections` section style.

## Current State Analysis

- `src/pages/shared/[token].astro` sets the privacy headers before any early return (`:25-27`), checks the rate limit first (`:35`), then the token format, then the `shared_summary` RPC through the anon client; outcomes `ok | not_found | limited | unavailable` with 200/404/429(+`Retry-After: 60`)/503. It uses `Layout` (no shell) with `colorScheme="system"` and `privateLink` (robots + referrer meta).
- Its ok view (`:91-138`): 720 px column, h1 `SHARED_SUMMARY_COPY.heading`, the meal-plan disclaimer (`Alert info role="note"`), a row with "Wygenerowano: <date>" / "Link ważny do: <date>" and an outline "Drukuj" button (`print:hidden`, `#print-summary`), then `SummarySections`. Error views: h1 + muted paragraph from `MESSAGES` (`:82-86`). No brand line above the heading (README decision 4 is already satisfied).
- `src/components/SummarySections.astro` renders the three section cards (S-49 style) for both pages.
- `src/pages/summary.astro` prints through `window.print()`; the shell hides itself in print (`AppShell.astro:62-135`), the share column and header buttons carry `print:hidden`, the grid is `print:block`. Print uses the current theme tokens: in dark mode the text prints light (backgrounds are not printed by default), which the `.paper` scope fixes.
- Tokens: `:root` / `.dark` in `src/styles/global.css` with `@theme inline` mapping (`:99`), so re-declaring `--background`, `--foreground` … on an element re-themes every token utility below it. `--elevation` exists (`:51`, `:96`). `chart-tokens` / `shell-tokens` repo tests parse `:root {` / `.dark {` blocks by `indexOf`, so a new `.paper {` block does not collide.
- Pins: `src/lib/summary.repo.test.ts` (disclaimer constants on both pages, anon RPC, privacy headers, print-hidden share column), `src/lib/app-shell.repo.test.ts:43` (shared page has no shell), `src/lib/errors.test.ts` (copy constants).
- Wording-proof harness to adapt: `context/archive/2026-10-31-summary-share-r2/baseline/capture.mjs` (+ `restrip.mjs` with the `strip()` fix for `>` inside class attributes).

## Desired End State

- `/shared/<token>` (ok): 760 px column (padding 24/16/48 on a phone, 40/32/64 and gap 20 from 860 px), h1, a bordered meta box (`border`, `rounded-lg`, `bg-card`, 16 px padding) holding two label/value rows — "Link ważny do: <expiry>" then "Wygenerowano: <date>" — and the outline "Drukuj" button with a decorative printer icon; then the disclaimer notice; then the three section cards.
- Not-found/expired, too-many-requests and service-unavailable: 560 px column, h1 unchanged, body in an `Alert` with icon — not-found `info` (no `role="alert"`), too-many-requests `warning` (solid fill) and unavailable `destructive`, both `role="alert"`. Status codes, `Retry-After` and headers unchanged.
- Print of `/summary` and `/shared/<token>`: wrapper carries `paper`; in print it re-declares the tokens (ink `oklch(0.18 0.01 205)` on `oklch(1 0 0)`, rules `oklch(0.55 0.01 205)`), so output is dark on white in light and dark mode; h1 1.75rem; sections are plain blocks (no card border/padding/radius) with a 1.5 px ink rule under each h2; rows keep mid-grey dividers and never split across pages; the disclaimer is a square note with a 1.5 px ink border; `@page { margin: 16mm }`; no shell, buttons or share column.
- `<main>`/`<body>` text of every captured state has the same lines before and after (only line order on the shared page and clock-minute values may differ, each listed in `decisions.md`).

### Key Discoveries:

- `@theme inline` (`global.css:99`) makes token utilities read `var(--background)` etc. directly, so the `.paper` scope is a plain custom-property re-declaration — no new token names (tokens.md: "Re-declares existing names inside the print sheet … No new names").
- `Alert` defaults to `role="alert"` (`src/components/ui/alert.tsx`); the not-found notice must pass `role={undefined}` as S-49 did; the `info` variant's border and icon follow `--info`, which `.paper` sets to ink.
- The shared page uses `colorScheme="system"` (adds `.dark` on `<html>` from the OS); the `.paper` re-declaration sits on a descendant, so it wins over `.dark` in print. No `dark:` utilities exist inside the printed area (`SummarySections`, disclaimer); keep it that way.
- The local workerd dev server simulates the `SHARE_RATE_LIMITER` binding (`wrangler.jsonc` limit 30 per 60 s), so the 429 state can be captured locally; once it fires, every shared GET from that IP is limited for the window, so it must be the last shared state captured.
- The S-49 `strip()` regex fix (a `>` inside `has-[>svg]` classes) must be carried into the new harness.

## What We're NOT Doing

- An on-screen print preview (prototype `R2Print` desk + A4 sheet + print bar); `--elevation` stays unused here (FOLLOW-UP in `decisions.md`).
- The prototype's print brand line ("Dozelia" + "Wygenerowano") and any brand line on the shared page.
- The prototype's loading skeleton on the shared page.
- Changing the `shared_summary` database function, migrations, the rate limiter, `checkShareRateLimit`, the share/revoke routes, `src/pages/summary/share.astro` (S-50), `AppShell.astro`, `src/lib/navigation.ts` or its tokens.
- Any wording change; `SummarySections` text, props and screen styling stay as S-49 left them.
- A print stylesheet for other pages.

## Implementation Approach

Capture "before" text from unmodified source. Then add the print scope (tokens in `global.css`, print classes on the shared section component and the two page wrappers) with repo tests. Then restyle the shared page on screen, capture "after" and diff, and run all gates. Colours only through token utilities; merge variant output with overrides only through `cn()` / the components' `className` (lessons).

## Critical Implementation Details

- **Capture order and port**: run the dev server on port 4381 only (`npm run dev -- --port 4381`); if `.dev.vars` is missing create it from `npx supabase status` (`SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) without printing values. Capture the 429 state last, and restart the dev server between the "before" and "after" runs so the limiter window starts empty.
- **Print tokens must cover what the printed area uses**: re-declare at least `--background`, `--foreground`, `--card`, `--card-foreground`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--primary`, `--info`, `--ring` (tokens.md list plus `--input`, which the dashed empty-state boxes use) — otherwise a dark-mode token leaks into print.

## Phase 1: Baseline capture

### Overview

Record the text of every state this slice touches from unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/doctor-page-print/baseline/capture.mjs` (new, adapted from `context/archive/2026-10-31-summary-share-r2/baseline/capture.mjs`, including its `strip()` fix)

**Intent**: Reuse the local-only harness (refuses non-local `BASE_URL`, synthetic accounts deleted via `/api/account/delete`, `<main>`/`<body>` text with e-mail and token masked) for this slice's states.

**Contract**: `BASE_URL=http://localhost:4381 node context/changes/doctor-page-print/baseline/capture.mjs <out-dir> [--html]`. States, in this order: `summary` (dose + weight + nausea day, signed in), `shared` (anonymous GET of a link created for that account), `shared-empty` (link of an account with no entries), `shared-revoked` (link ended through `/api/summary/shares/revoke`, then fetched → neutral 404 page), `shared-not-found` (`/shared/` + a malformed token → 404), and last `shared-limited` (repeat anonymous GETs until a 429; record the status, `Retry-After` and body). Each shared state also records the status code and the `X-Robots-Tag`, `Cache-Control`, `Referrer-Policy` headers in a `.headers.txt`.

#### 2. Before capture

**File**: `context/changes/doctor-page-print/baseline/before/` (generated)

**Intent**: Run the harness against a fresh dev server on port 4381 from unmodified `src/`.

**Contract**: one `.main.txt`, `.page.txt` (and `.headers.txt` for shared states) per state plus `--html` copies; capture date (Europe/Warsaw) and empty `git status --short src/` recorded in `decisions.md`.

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 6 states from unmodified source (`git status --short src/` empty at capture time)
- `shared-limited` returned 429 with `Retry-After: 60`; `shared-revoked` and `shared-not-found` returned 404
- Every synthetic account deleted (harness exit code 0, each delete line "ok")
- `npm run lint` passes (lints the new `.mjs`)

---

## Phase 2: Print view (`.paper` scope)

### Overview

Printing the summary produces the round-2 paper sheet on both pages, dark on white whatever the theme.

### Changes Required:

#### 1. Paper tokens and page margin

**File**: `src/styles/global.css`

**Intent**: Add the `.paper` scope inside `@media print`, re-declaring existing token names with the tokens.md / `r2.css` `.paper` values (ink on white, muted `oklch(0.96 0.004 95)`, muted-foreground `oklch(0.36 0.01 205)`, border and input `oklch(0.55 0.01 205)`, primary/info/ring ink), plus `@page { margin: 16mm; }`.

**Contract**: no new custom-property names; `:root` and `.dark` blocks untouched; the block is only active in print.

#### 2. Section blocks in print

**File**: `src/components/SummarySections.astro`

**Intent**: In print, each section card becomes a plain block (no border, radius, padding, background) with its h2 at 1.125rem, a 1.5 px `border-foreground` rule beneath and `break-after: avoid`; each row gets `break-inside: avoid`. Screen styling unchanged.

**Contract**: `print:` utilities only, added through the `Card` `className` and the existing class constants; props, markup and text unchanged.

#### 3. Page wrappers

**File**: `src/pages/summary.astro`, `src/pages/shared/[token].astro`

**Intent**: Add `paper` to the page wrapper div on both pages; in print the wrapper uses 1rem / 1.45 body text, the h1 is 1.75rem, and the disclaimer `Alert` prints square with a 1.5 px ink border. Existing `print:hidden` and `print:block` stay.

**Contract**: wrapper class list gains `paper print:text-base print:leading-[1.45]`; h1 gains `print:text-[1.75rem]`; disclaimer `Alert` gains `print:rounded-none print:border-[1.5px] print:border-foreground` via `className`. The S-49 pins in `summary.repo.test.ts` (share column and header button `print:hidden` literals) keep passing.

#### 4. Repo tests

**File**: `src/lib/summary.repo.test.ts`

**Intent**: Pin the print invariants: `global.css` has a `.paper` block inside `@media print` whose every re-declared name already exists in `:root`, with ink `oklch(0.18 0.01 205)` on `oklch(1 0 0)` and rules `oklch(0.55 0.01 205)`, and an `@page` margin; both pages' wrappers carry `paper`; both print buttons stay `print:hidden`; no `dark:` utility in `SummarySections.astro` or `shared/[token].astro`, and in `summary.astro` exactly one (`dark:bg-destructive` on the revoke button at ~`:209`, inside the `print:hidden` share column), so a second one fails the test.

**Contract**: new `describe` block reading `global.css`, `summary.astro`, `shared/[token].astro`; existing assertions unchanged.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new print-scope cases in `summary.repo.test.ts`
- `npm run lint` and `npx astro check` pass
- `npm run build` passes; the built CSS contains the `.paper` rule inside `@media print` and the `@page` margin
- Colour scan and copy scan stay green with no new allow-list entry

#### Manual Verification:

- Print preview of `/summary` in light and in dark mode: dark text on white, mid-grey row dividers, a ruled heading over each section, the disclaimer in a square bordered note, no shell, buttons or share column
- Print preview of `/shared/<token>` in dark mode: same sheet, meta box printed, no "Drukuj" button
- Greyscale print preview: rules and the disclaimer border stay visible

**Implementation Note**: After automated verification passes, list the manual rows under NEEDS HUMAN CHECK in `decisions.md` and continue (unattended run).

---

## Phase 3: Shared doctor page and wording proof

### Overview

Restyle `/shared/[token]` on screen, capture "after", diff against "before", run all gates.

### Changes Required:

#### 1. Ok view

**File**: `src/pages/shared/[token].astro`

**Intent**: 760 px column with the `.sh` spacing (`@container` on the wrapper, `@min-[53.75rem]:` steps as on `/summary`); h1; meta box as described in Desired End State with one block per row ("Link ważny do: <time>", "Wygenerowano: <time>", label muted, value semibold tabular, label/value columns), and "Drukuj" with a decorative `Printer` icon (`#print-summary`, `print:hidden`, script unchanged); then the disclaimer; then `SummarySections` with the same props.

**Contract**: frontmatter logic (headers, rate limit, token check, RPC, outcomes, statuses) unchanged; `Layout` with `colorScheme="system"` and `privateLink` unchanged; no `AppShell`, no brand line, no account data; each meta row keeps its text as one block with the label's colon.

#### 2. Message views

**File**: `src/pages/shared/[token].astro`

**Intent**: 560 px column; h1 unchanged; the body moves into an `Alert` with icon: `not_found` → `info` with `role={undefined}`; `limited` → `warning`; `unavailable` → `destructive` (both keep the default `role="alert"`). `ok` without a summary still falls back to the not-found message.

**Contract**: `MESSAGES` gains a variant per outcome; heading/body constants unchanged; variant output merged only through the component's `className`.

#### 3. Repo test

**File**: `src/lib/summary.repo.test.ts`

**Intent**: Pin the shared-page invariants the restyle could break: rate limit checked before `isValidShareToken` and before `rpc(`; statuses 404/429/503 and `Retry-After` present; `MESSAGES` maps `not_found`/`limited`/`unavailable` to the `SHARED_SUMMARY_COPY` constants (unavailable → `heading` + `unavailableBody`); no "Dozelia" literal and no `user`/`email` from `Astro.locals` in the page.

**Contract**: new `it` blocks in the existing "shared summary page" `describe`.

#### 4. After capture and diff

**File**: `context/changes/doctor-page-print/baseline/after/` (generated)

**Intent**: Restart the dev server on port 4381, run the same harness, compare every `.txt` with `before/`.

**Contract**: `.headers.txt` and status codes identical; `.main.txt`/`.page.txt` compared as sorted lines are identical except clock-minute values (expiry/creation minute), each listed in `decisions.md`; line-order changes on `shared` (meta box before the disclaimer, expiry before generated date) listed as by design.

### Success Criteria:

#### Automated Verification:

- Status codes and privacy headers identical before and after for all shared states (404, 429 + `Retry-After: 60`, `noindex, nofollow`, `no-store`, `no-referrer`)
- `<main>` and `<body>` text identical before and after as sorted lines for all 6 states (clock-minute lines and the by-design order change listed in `decisions.md`)
- `shared` HTML contains no "Główna nawigacja", no e-mail and no "Dozelia"; the not-found HTML has no `role="alert"`; the 429 HTML has `role="alert"`
- `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass
- `BASE_URL=http://localhost:4381 npm run smoke` passes

#### Manual Verification:

- `/shared/<token>` at 360 px and desktop, light and dark: meta box with label/value rows and the printer-icon button, disclaimer, section cards; no horizontal scroll
- Not-found, too-many-requests and service-unavailable pages at 360 px, light and dark: info notice, solid warning notice with icon, destructive notice
- Screen reader: the not-found page does not announce an alert; the 429 page does

---

## Testing Strategy

### Unit Tests:

- `summary.repo.test.ts`: print scope in `global.css` (existing names only, tokens.md values, `@page`), `paper` on both wrappers, print buttons hidden, no `dark:` in printed markup (`summary.astro` allow-listed once, in the hidden share column); shared page rate-limit order, statuses, message constants, no brand/account data. Existing disclaimer, anon-RPC and header pins stay.

### Integration Tests:

- Capture harness before/after (wording, statuses, headers) over 6 states, 429 last.
- `npm run smoke` against port 4381.

### Manual Testing Steps:

1. `npm run dev -- --port 4381`, sign up on local Supabase, log a dose, a weight and a nausea day, create a share link on `/summary`.
2. Open the link signed out at 360 px and desktop, light and dark; print preview in dark mode.
3. Print preview `/summary` in dark mode.
4. Open a malformed link, an ended link and (after 30 quick reloads) the rate-limited page.

## Performance Considerations

None: classes and a few lines of print CSS.

## Migration Notes

None.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-51)
- Prototype: `context/design/redesign-round-2/prototype/r2-shared.jsx`, `r2-summary.jsx` (`R2Print`, `R2Sections`), `r2.css` (`.sh`, `.sh-meta`, `.kvl`, `.paper`, `.ps`, `.pn`, `@media print`, `@page`)
- Design notes: `context/design/redesign-round-2/README.md` (decision 4), `tokens.md` (`.paper`, `--elevation`); `context/foundation/design-brief-redesign.md`
- Prior slice: `context/archive/2026-10-31-summary-share-r2/` (harness, `SummarySections` style, decisions)
- Lessons: `context/foundation/lessons.md` (cn() merging, NEEDS HUMAN CHECK, wording-frozen follow-ups, pinned constants)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 6 states from unmodified source (`git status --short src/` empty at capture time) — 7a6f6a2
- [x] 1.2 `shared-limited` returned 429 with `Retry-After: 60`; `shared-revoked` and `shared-not-found` returned 404 — 7a6f6a2
- [x] 1.3 Every synthetic account deleted (harness exit code 0, each delete line "ok") — 7a6f6a2
- [x] 1.4 `npm run lint` passes (lints the new `.mjs`) — 7a6f6a2

### Phase 2: Print view (`.paper` scope)

#### Automated

- [x] 2.1 `npm test` passes, including the new print-scope cases in `summary.repo.test.ts` — 945b5b1
- [x] 2.2 `npm run lint` and `npx astro check` pass — 945b5b1
- [x] 2.3 `npm run build` passes; the built CSS contains the `.paper` rule inside `@media print` and the `@page` margin — 945b5b1
- [x] 2.4 Colour scan and copy scan stay green with no new allow-list entry — 945b5b1

#### Manual

- [ ] 2.5 Print preview of `/summary` in light and dark mode: dark on white, mid-grey dividers, ruled section headings, square bordered disclaimer, no shell, buttons or share column
- [ ] 2.6 Print preview of `/shared/<token>` in dark mode: same sheet, meta box printed, no "Drukuj" button
- [ ] 2.7 Greyscale print preview: rules and the disclaimer border stay visible

### Phase 3: Shared doctor page and wording proof

#### Automated

- [x] 3.1 Status codes and privacy headers identical before and after for all shared states — eb825ac
- [x] 3.2 `<main>` and `<body>` text identical before and after as sorted lines for all 6 states (exceptions listed in `decisions.md`) — eb825ac
- [x] 3.3 `shared` HTML has no "Główna nawigacja", e-mail or "Dozelia"; not-found has no `role="alert"`; 429 has `role="alert"` — eb825ac
- [x] 3.4 `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass — eb825ac
- [ ] 3.5 `BASE_URL=http://localhost:4381 npm run smoke` passes

#### Manual

- [ ] 3.6 `/shared/<token>` at 360 px and desktop, light and dark: meta box, printer-icon button, disclaimer, section cards; no horizontal scroll
- [ ] 3.7 Not-found, too-many-requests and service-unavailable pages at 360 px, light and dark: info, solid warning and destructive notices with icons
- [ ] 3.8 Screen reader: not-found does not announce an alert; the 429 page does
