# Summary, share card and active links in the new design — Implementation Plan

## Overview

Roadmap slice S-49 (milestone redesign-round-2, PRD refs MS-03, MS-07). The `/summary` screen view, its share card, the "Aktywne linki" list and the created-link page (`/summary/share`) move to the round-2 design (`context/design/redesign-round-2/prototype/r2-summary.jsx`, `r2.css`). Behaviour stays as it is: consent checkbox, lifetime choice (1, 7 or 14 days), the second tap to end a link and the "link shown once" notice keep their behaviour and wording. The only new string is "Tworzenie linku..." on the share button while the link is being created (approved by the orchestrator; native-speaker read pending). Wording is frozen and proved with a before/after text capture, as in S-46.

## Current State Analysis

- `src/pages/summary.astro` is one 720 px column inside `AppShell`: h1, success/error alerts from the query string, the meal-plan disclaimer, a "Wygenerowano" row with "Pobierz CSV" and "Drukuj", the three section cards (`SummarySections`), then one share card that holds the create form and the "Aktywne linki" list (`summary.astro:96-239`).
- The share form is a plain no-JS POST to `/summary/share`; the lifetime radios and the consent checkbox are `required`, so the browser blocks submission without consent (`summary.astro:162-196`). A missing consent that reaches the server redirects to `/summary?error=share_consent_required` (`src/lib/errors.ts:34`).
- Ending a link uses native `<details>`/`<summary>` ("Zakończ link") whose panel holds the note and a destructive submit "Zakończ link z dnia <date>" posting to `/api/summary/shares/revoke` (`summary.astro:217-237`). Works without JavaScript.
- `src/pages/summary/share.astro` creates the link on POST and renders the created-link page: h1, a card with the read-only URL field, "Link działa do: <expiry>", the `onceNote` as a muted paragraph, and the "Wróć do podsumowania" outline link (`share.astro:64-87`).
- `src/components/SummarySections.astro` renders the three section cards and is shared with `/shared/[token]` (S-51's page).
- Print: the shell hides itself (`AppShell.astro:62-135`, `print:hidden`, `print:block!`); on `/summary` the CSV/print buttons and the share card carry `print:hidden`. `/shared/[token]` has its own print button.
- All wording comes from `SUMMARY_COPY`, `SHARE_COPY`, `MEAL_PLAN_DISCLAIMER` (`src/lib/errors.ts:117-157`, pinned in `src/lib/errors.test.ts:260-300`).

## Desired End State

- `/summary` (phone): header row with h1, "Pobierz CSV" and "Drukuj" (each with a decorative icon), "Wygenerowano" under them; then the share card, the "Aktywne linki" card, the disclaimer and the three section cards.
- `/summary` (content area ≥ 860 px): two columns, 5fr left (share card + active links) and 7fr right (disclaimer + sections), the prototype's `.g2.w57` split. Source order equals visual order at every width (WCAG 2.4.3): the share column is first in the DOM and first visually, with no `order-*` classes. The prototype puts the share column on the right (`.g2.w75` + `.rev`); that placement is deliberately not copied because it would make keyboard focus start on the right-hand column (decision in `decisions.md`).
- Share card: heading with a link icon, explanation, the three lifetime tiles, consent as a bordered checkbox row, a full-width primary "Utwórz link" that shows "Tworzenie linku..." and is disabled while the POST is in flight.
- "Aktywne linki" is its own card; each link is a row with a `Utworzono / Ważność / Link działa do` key-value list and an outline "Zakończ link" disclosure whose open panel (muted background) shows the note and the destructive confirm button.
- Created-link page: 640 px column, h1, card with label + monospace read-only URL field + "Link działa do", the `onceNote` as a warning notice (solid `bg-warning` fill with icon), "Wróć do podsumowania" outline button with a back icon.
- `<main>` and `<body>` text of every captured state is identical before and after (diff empty).
- Print of `/summary` still hides the share column, the header buttons and the shell, and lays out in one column.

### Key Discoveries:

- `SummarySections.astro` is shared with `/shared/[token]`; the prototype's `R2Sections` is shared the same way, so restyling it here changes the doctor page's section cards too. Its text must stay identical on both pages (the `shared` capture proves it).
- The shell breakpoint is `--breakpoint-shell: 53.75rem` (`src/styles/global.css:149`) measured on the viewport; the prototype splits the summary on the **container** width (`@container (min-width:860px)`, `r2.css:233`). A container query measures the content box, so the `px-8` padding of `<main>` and the 248 px side nav both count: the split starts at roughly a 1170 px viewport.
- The prototype's `.rev` (`order: 2`) moves the first-in-source share column to the right, so tab order would not follow the visual order. This plan drops `.rev` and uses the `.g2.w57` column split instead.
- Disabled form controls are not submitted. The prototype disables the lifetime fieldset while busy (`r2-summary.jsx:30`); doing that in the submit handler would drop `lifetime_days`/`consent` from the POST.
- `Alert` has a `warning` variant (`src/components/ui/alert.tsx:13`) that matches the colour rule for warning (solid fill, icon, label); its default `role="alert"` must be overridden.
- `summary.repo.test.ts` forbids `/shared/`, `shareUrl` and `token_hash` in `summary.astro`; the S-46 capture harness (`context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`) already captures `summary`, `summary-share-created` and `shared`.

## What We're NOT Doing

- The print view and `/shared/[token]` layout (S-51). Only the shared `SummarySections` classes reach the doctor page; its heading, layout and print button are untouched.
- "Kopiuj link", "Skopiowano", "Link skopiowany do schowka." and select-on-focus of the URL field (S-50).
- The prototype's client-side consent validation, inline consent error, create-fail alert inside the card, loading skeletons and retry buttons. Errors keep using the existing query-string alerts at the top of `/summary`.
- Replacing the `<details>` disclosure with a JS `aria-expanded` button.
- Changing `AppShell.astro`, `src/lib/navigation.ts`, shell tokens or `global.css` tokens.
- Any API, schema, migration or wording change other than adding `SHARE_COPY.creating`.

## Implementation Approach

Capture "before" text on untouched source first. Then restyle `/summary` (layout, header, share card with the busy state, active-link card, section cards), then the created-link page, capture "after" and diff. Use only tokens from `global.css` and shadcn pieces from `src/components/ui/`; merge variant output with overrides through `cn()` only (lessons). Icons are lucide, `aria-hidden`.

## Critical Implementation Details

- **Busy state must not drop form values**: in the share form's `submit` handler, disable only the submit button and swap its text; never disable the fieldset, radios or checkbox. Native `required` validation runs before `submit` fires, so the busy state never appears for an invalid form. Restore the button on `pageshow` with `event.persisted` (back/forward cache), or the user returns to a dead button.
- **New string through a constant**: "Tworzenie linku..." lives in `SHARE_COPY.creating` and reaches the script through a `data-*` attribute on the button, so it is pinned in `errors.test.ts` and never appears as a literal in the page or script.

## Phase 1: Baseline capture

### Overview

Record the text of every state this slice touches from unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/summary-share-r2/baseline/capture.mjs` (new, adapted from `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`)

**Intent**: Reuse the S-46 harness (local-only `BASE_URL` guard, synthetic accounts deleted via `/api/account/delete`, `<main>`/`<body>` text with e-mail and token masked) for this slice's states.

**Contract**: `BASE_URL=http://localhost:4351 node context/changes/summary-share-r2/baseline/capture.mjs <out-dir> [--html]`. States: `summary-empty` (no data), `summary` (dose + weight + nausea day today + one active link created before the GET), `summary-share-failed` (`/summary?error=share_failed`), `summary-consent` (`/summary?error=share_consent_required`), `summary-revoked` (a link created and ended through `/api/summary/shares/revoke`, then the page with its redirect query), `summary-share-created` (POST `/summary/share`, lifetime 7), and `shared` (fetched without cookies from the created link before the account is deleted). Implementer checks the nausea and revoke routes' exact form fields and redirect targets in `src/pages/api/`.

#### 2. Before capture

**File**: `context/changes/summary-share-r2/baseline/before/` (generated)

**Intent**: Run the harness against a dev server on port 4351 from unmodified `src/`, with `.dev.vars` holding local keys only.

**Contract**: one `.main.txt` and `.page.txt` per state (plus `--html` copies); capture date (Europe/Warsaw) and `git status --short src/` (empty) recorded in `decisions.md`.

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time)
- Every synthetic account deleted (harness exit code 0, each delete line "ok")
- `npm run lint` passes (lints the new `.mjs`)

#### Manual Verification:

- (none)

---

## Phase 2: Summary screen

### Overview

Restyle `/summary`: header row, two-column layout, share card with the busy state, active-link card, section cards.

### Changes Required:

#### 1. New string

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: Add the approved busy label to `SHARE_COPY` and pin it next to the existing share pins.

**Contract**: `SHARE_COPY.creating = "Tworzenie linku..."` (three ASCII dots, as approved); pinned with `toEqual`.

#### 2. Page layout and header

**File**: `src/pages/summary.astro`

**Intent**: Header row (h1, "Pobierz CSV" with a download icon, "Drukuj" with a printer icon, "Wygenerowano" on its own line under them), success/error alerts unchanged below it, then the two-column grid: share column first in the DOM and first visually (top on a phone, left column from a content width of 860 px); disclaimer and `SummarySections` second (below on a phone, right column on desktop). Source order = visual order at every width; no `order-*` class on any grid child.

**Contract**: `main` becomes an `@container` with max width ~1120 px; grid `@min-[53.75rem]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`, no `order-*` classes (focus order = visual order); share column and header buttons keep `print:hidden`; the grid is one column in print (`print:block`). Card padding 20 px, card gap 16 / 24 px, controls 48 px (tokens.md spacing). Existing `#print-summary` id and its click script stay.

#### 3. Share card and busy state

**File**: `src/pages/summary.astro`

**Intent**: Share card in the prototype style: h2 with a decorative link icon, explanation, existing lifetime tiles (keep the radio markup, `required`, default 7), consent as a bordered row (`border-input`, rounded, padding, 48 px min height) around the same checkbox, full-width primary submit. Add the busy behaviour from "Critical Implementation Details".

**Contract**: form `method="POST" action="/summary/share"`, `name="lifetime_days"` and `name="consent" value="1"` unchanged; submit button carries `data-busy-label={SHARE_COPY.creating}`; while busy the button is `disabled` and the card has `aria-busy="true"`.

#### 4. Active-link card

**File**: `src/pages/summary.astro`

**Intent**: "Aktywne linki" becomes its own card (h2) in the share column. Each link is a row with the three-row key-value list (muted labels, semibold tabular values) and the existing `<details>` disclosure, its `<summary>` styled as a small outline button in the destructive colour; the open panel has a muted background and rounded corners and holds the note and the full-width destructive confirm button. Failed/empty/truncated states keep their text.

**Contract**: `<details>`/`<summary>` kept, `aria-label` on the summary unchanged, revoke form fields unchanged; colours only from tokens (`destructive`, `muted`, `border`); `dark:bg-destructive` override kept through `cn()`.

#### 5. Section cards

**File**: `src/components/SummarySections.astro`

**Intent**: Round-2 section style: h2 at the section-title step (1.25rem / 650), rows with 12 px vertical padding, 56 px min height and top borders, dates tabular. Applies to `/summary` and `/shared/[token]` alike; text unchanged.

**Contract**: props and markup structure unchanged; class changes only.

#### 6. Repo test

**File**: `src/lib/summary.repo.test.ts`

**Intent**: Pin the slice's invariants in the page source: the busy label comes from `SHARE_COPY.creating`, the script never disables the fieldset/radios/checkbox, the share column and header buttons stay `print:hidden`, and the share column precedes `<SummarySections` in source with no `order-` class in the page (focus order = visual order).

**Contract**: new `it` blocks reading `summary.astro`; existing assertions unchanged.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new `SHARE_COPY.creating` pin and the new `summary.repo.test.ts` cases
- `npm run lint` and `npx astro check` pass
- `npm run build` passes
- Colour scan and copy scan stay green with no new allow-list entry
- `/summary` HTML (curl on port 4351, signed-in synthetic account) contains `data-busy-label="Tworzenie linku..."`, `print:hidden` on the share column, the `<details>` disclosure for each active link, and no `/shared/`
- POST `/summary/share` with `lifetime_days=7&consent=1` still returns the created-link page; without `consent` it still redirects to `/summary?error=share_consent_required`

#### Manual Verification:

- At 360 px: header row, then share card, active links, disclaimer and sections in that order; lifetime tiles in one row of three; no horizontal overflow (light and dark)
- At a desktop width ≥ 1200 px: two columns, share and active links on the left, summary sections on the right; Tab from the page header reaches the share form, then the active links, then the sections (visual order); the "Zakończ link" disclosure opens a muted panel and its confirm button ends the link
- Tapping "Utwórz link" with consent shows "Tworzenie linku..." on a disabled button until the created-link page loads; without consent the browser blocks the submit and the button never changes; returning with the browser's Back button shows "Utwórz link" enabled
- Print preview of `/summary`: no shell, no share column, no header buttons; disclaimer and the three sections in one column

**Implementation Note**: After automated verification passes, list the manual rows under NEEDS HUMAN CHECK in `decisions.md` and continue (unattended run).

---

## Phase 3: Created-link page and wording proof

### Overview

Restyle `/summary/share`, capture "after", diff against "before", run all gates.

### Changes Required:

#### 1. Created-link page

**File**: `src/pages/summary/share.astro`

**Intent**: 640 px column; card with the label, the read-only URL field in a monospace face at 15 px, and "Link działa do: <strong>"; the `onceNote` moves out of the card into an `Alert variant="warning"` (solid fill, icon) with `role="note"`; "Wróć do podsumowania" outline button with a decorative back icon. Leave room in the card for S-50's copy button (field and expiry stacked in a grid with 8 px gap, as `.linkbox`).

**Contract**: server logic, headers (`no-store`, `no-referrer`), `privateLink`, `id="share-link"` and its label unchanged; `onceNote` rendered as one string, unchanged.

#### 2. After capture and diff

**File**: `context/changes/summary-share-r2/baseline/after/` (generated)

**Intent**: Same harness, same port; diff every `.main.txt` and `.page.txt` against `before/`.

**Contract**: `diff -r before after` restricted to `.txt` is empty, except clock-dependent values (share expiry/creation minute) which are recorded in `decisions.md` with the exact lines.

### Success Criteria:

#### Automated Verification:

- `<main>` and `<body>` text identical before and after for all 7 states (only clock-minute lines may differ, each listed in `decisions.md`)
- `shared` text identical before and after (the shared `SummarySections` change does not alter the doctor page's text)
- Created-link HTML contains no `role="alert"` on the once-notice, keeps `Cache-Control: no-store` and `Referrer-Policy: no-referrer` (curl `-D -`)
- `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass
- `npm run smoke` passes against the dev server on port 4351 (`BASE_URL=http://localhost:4351`)

#### Manual Verification:

- Created-link page at 360 px and desktop, light and dark: monospace link field, expiry line, warning notice with icon and solid fill, back button with icon
- `/shared/<token>` section cards still read well with the new section style (light and dark)
- Native-speaker read of "Tworzenie linku..." (incl. three dots vs "…")

---

## Testing Strategy

### Unit Tests:

- `errors.test.ts`: `SHARE_COPY.creating` pin.
- `summary.repo.test.ts`: busy label from the constant, no disabling of form inputs, `print:hidden` on the share column and header buttons, share column before the sections in source with no `order-` class; existing disclaimer and no-URL pins stay.

### Integration Tests:

- Capture harness before/after (wording proof) over 7 states.
- `npm run smoke` (auth flow, account deletion).
- curl checks of the share POST (with and without consent) and the created-link headers.

### Manual Testing Steps:

1. `npm run dev -- --port 4351`, sign up on local Supabase, log a dose and a weight, open `/summary` at 360 px and at ≥ 1200 px.
2. Create a link with 1 day; check the busy label, the created-link page, Back.
3. End the link through the disclosure; check the success notice and that the list is empty.
4. Print preview `/summary`.
5. Open the created link signed out and check the section cards.

## Performance Considerations

None: markup and classes only, plus a few lines of inline script.

## Migration Notes

None.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-49)
- Prototype: `context/design/redesign-round-2/prototype/r2-summary.jsx`, `r2.css` (`.ph`, `.g2.w75`, `.rev`, `.life`, `.kvl`, `.al`, `.xp`, `.linkbox`, `.rl`)
- Design notes: `context/design/redesign-round-2/README.md`, `tokens.md`; `context/foundation/design-brief-redesign.md`
- Wording-proof pattern: `context/archive/2026-10-31-app-shell-navigation/` (capture harness, decisions)
- Lessons: `context/foundation/lessons.md` (cn() merging, NEEDS HUMAN CHECK, wording-frozen follow-ups, pinned constants)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time)
- [x] 1.2 Every synthetic account deleted (harness exit code 0, each delete line "ok")
- [x] 1.3 `npm run lint` passes (lints the new `.mjs`)

### Phase 2: Summary screen

#### Automated

- [x] 2.1 `npm test` passes, including the new `SHARE_COPY.creating` pin and the new `summary.repo.test.ts` cases
- [x] 2.2 `npm run lint` and `npx astro check` pass
- [x] 2.3 `npm run build` passes
- [x] 2.4 Colour scan and copy scan stay green with no new allow-list entry
- [x] 2.5 `/summary` HTML contains `data-busy-label="Tworzenie linku..."`, `print:hidden` on the share column, the `<details>` disclosure for each active link, and no `/shared/`
- [x] 2.6 POST `/summary/share` with consent returns the created-link page; without consent it redirects to `/summary?error=share_consent_required`

#### Manual

- [ ] 2.7 At 360 px: header, share card, active links, disclaimer, sections in order; tiles in one row; no overflow (light and dark)
- [ ] 2.8 At ≥ 1200 px: two columns, share and active links on the left; Tab order follows visual order; disclosure opens a muted panel and ends the link
- [ ] 2.9 Busy label shown on a disabled button during create; never without consent; Back restores "Utwórz link"
- [ ] 2.10 Print preview of `/summary`: no shell, share column or header buttons; one column

### Phase 3: Created-link page and wording proof

#### Automated

- [x] 3.1 `<main>` and `<body>` text identical before and after for all 7 states (clock-minute lines listed in `decisions.md`)
- [x] 3.2 `shared` text identical before and after
- [x] 3.3 Created-link HTML has no `role="alert"` on the once-notice and keeps `no-store` / `no-referrer`
- [x] 3.4 `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass
- [x] 3.5 `npm run smoke` passes against port 4351

#### Manual

- [ ] 3.6 Created-link page at 360 px and desktop, light and dark: monospace field, expiry, warning notice, back button
- [ ] 3.7 `/shared/<token>` section cards read well with the new section style (light and dark)
- [ ] 3.8 Native-speaker read of "Tworzenie linku..."
