# Copy the share link with one button — Implementation Plan

## Overview

Roadmap slice S-50 (milestone redesign-round-2, PRD refs MS-04, MS-07). The created-link page `/summary/share` (restyled by S-49) gets a "Kopiuj link" button that copies the newly created link to the clipboard and confirms it with a visible "Skopiowano" label and a screen-reader announcement "Link skopiowany do schowka." (README decision 3, `context/design/redesign-round-2/README.md:25`; prototype `prototype/r2-summary.jsx:55-63`). The read-only field stays as the fallback: it works without JavaScript and whenever the clipboard is unavailable or refused. The three strings are new, approved for building by the orchestrator, and listed for a native-speaker read. The link is shown once, so the copy code never stores, logs, sends or persists it.

## Current State Analysis

- `src/pages/summary/share.astro:69-87` renders the created-link page inside `AppShell`: h1, a `Card` with the label "Link do podsumowania", the read-only `Input` `#share-link` holding the URL, "Link działa do: <expiry>", the `onceNote` as a warning `Alert`, and the "Wróć do podsumowania" outline link. There is no `<script>` and no select-on-focus today; S-49 deferred select-on-focus to this slice (`context/archive/2026-10-31-summary-share-r2/decisions.md:21`).
- The page is served with `Cache-Control: no-store` and `Referrer-Policy: no-referrer` (`share.astro:62-65`); the raw token exists only in this response.
- Share wording lives in `SHARE_COPY` (`src/lib/errors.ts:134-158`) and is pinned in `src/lib/errors.test.ts:270-310`.
- Client behaviour in `.astro` pages is done with a plain processed `<script>` that enhances server-rendered markup and reads labels from `data-*` attributes (`src/pages/summary.astro:255-278`, busy label `data-busy-label`; `src/layouts/AppShell.astro:147-158`). No React island is used for this kind of enhancement.
- Repo gates that already cover this page: `color-scan.repo.test.ts` (tokens only), `copy-scan.repo.test.ts` (no English copy in pages), `app-shell.repo.test.ts`.
- The S-49 capture harness (`context/archive/2026-10-31-summary-share-r2/baseline/capture.mjs`) captures `summary-share-created` (and six other summary states) as `<main>`/`<body>` text with the share token masked; S-49 compared before/after as sorted lines, with clock-minute expiry values as the only accepted difference (`context/archive/2026-10-31-summary-share-r2/decisions.md:57`).

## Desired End State

- With JavaScript and a usable clipboard (`window.isSecureContext` and `navigator.clipboard.writeText` present): a full-width primary "Kopiuj link" button with a copy icon appears under the field. Pressing it writes the field's value to the clipboard; on success the label becomes "Skopiowano" with a check icon, and a visually hidden `role="status"` region announces "Link skopiowany do schowka.". Pressing again copies again and re-announces.
- If the copy is refused (promise rejects): no message, no error state; the label stays "Kopiuj link", and the field receives focus with its whole value selected, so the user can copy by hand.
- Without JavaScript or without the clipboard API: the button stays `hidden` (no dead control); the read-only field is unchanged and can be selected and copied by hand.
- With JavaScript, focusing the read-only field selects its whole value.
- The copy code touches the link only to pass it to `navigator.clipboard.writeText`: no `localStorage`/`sessionStorage`/IndexedDB/cookies, no `fetch`/`XMLHttpRequest`/`sendBeacon`, no `console`, no URL/history changes. A repo test enforces this.
- `SHARE_COPY` gains `copyLink: "Kopiuj link"`, `copied: "Skopiowano"`, `copiedStatus: "Link skopiowany do schowka."`, pinned in `errors.test.ts`.
- Before/after text capture: the only difference on `summary-share-created` is one added line `Kopiuj link` (plus clock-minute expiry values); every other captured state is identical.

### Key Discoveries:

- `share.astro` already imports `buttonVariants`, `cn` and lucide icons; the button follows the same pattern (`cn(buttonVariants({ size: "touch" }), "w-full")`, lessons: merge through `cn()`).
- Tailwind 4 preflight hides `[hidden]` with `display: none !important`, so a `hidden` attribute beats the `inline-flex` from `buttonVariants`; verify in the built CSS rather than assume.
- The capture's `strip()` drops `<script>` and `<svg>` and keeps text of hidden elements, so the hidden button's "Kopiuj link" appears in the "after" text; "Skopiowano" and the announcement live only in `data-*` attributes and therefore do not.
- `localhost` counts as a secure context, so the clipboard path is testable on `http://localhost:4391`; production is HTTPS.

## What We're NOT Doing

- No change to `/summary`, the share/revoke routes (`src/pages/api/summary/shares/*`), `src/lib/services/summary-share.ts`, the database, migrations or `/shared/[token]` (S-51).
- No change to the shell (`AppShell.astro`), `src/lib/navigation.ts` or tokens.
- No error message or retry for a refused copy (no invented error state); no `document.execCommand("copy")` fallback.
- No timer that resets "Skopiowano" back to "Kopiuj link" (the prototype has none).
- No React island; no new dependency; no browser test framework.
- No wording changes to existing strings; pre-existing wording issues become FOLLOW-UPs in `decisions.md` (lessons).

## Implementation Approach

Capture "before" on untouched source. Add the three constants with a pinning test, then add the button, the status region and a small processed `<script>` to `share.astro` that enhances only when the clipboard API exists. Add a repo test that reads `share.astro` and asserts the fallback field stays read-only, the button starts hidden, and the script contains none of the storage/network/logging APIs. Capture "after", diff, run all gates.

## Critical Implementation Details

- **User experience spec**: On a refused copy, focus the field and select its value (the fallback), but do not change the button label or announce anything. On success, clear the status text and set it again in the next animation frame (`requestAnimationFrame`), because a synchronous clear-and-set is coalesced by screen readers and a second press would not be announced. The click handler is `async` with `try`/`catch` around `await navigator.clipboard.writeText(...)`, so a synchronous throw takes the same refused path as a rejected promise. Select-on-focus calls `select()` and `setSelectionRange(0, value.length)` (iOS Safari ignores `select()` alone).
- **Privacy**: The script reads the URL from the field at click time and passes it only to `navigator.clipboard.writeText`; it must not copy the URL into any variable that outlives the handler, any attribute, or any other API.

## Phase 1: Baseline capture

### Overview

Record the "before" text of the created-link page and the other summary states from unmodified source.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/share-link-copy/baseline/capture.mjs` (copy of `context/archive/2026-10-31-summary-share-r2/baseline/capture.mjs`)

**Intent**: Reuse S-49's harness unchanged except for the default port, so the wording proof covers the same states.

**Contract**: `BASE_URL=http://localhost:4391 node context/changes/share-link-copy/baseline/capture.mjs <out-dir> [--html]`; default `BASE_URL` `http://localhost:4391`; local-only guard kept; every synthetic account deleted via `/api/account/delete`.

#### 2. Before capture

**File**: `context/changes/share-link-copy/baseline/before/`

**Intent**: Run the harness against `npm run dev -- --port 4391` on unmodified `src/`.

**Contract**: one `.main.txt`/`.page.txt` (+ `.html`) per state; capture date (Europe/Warsaw) and empty `git status --short src/` recorded in `decisions.md`. `.dev.vars` created from `npx supabase status` if missing (values never printed).

### Success Criteria:

#### Automated Verification:

- "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time)
- Every synthetic capture account deleted (harness exits 0)

---

## Phase 2: Copy button, constants and guards

### Overview

Add the strings, the button with its feedback and fallback behaviour, and the tests that pin wording and privacy.

### Changes Required:

#### 1. Copy constants

**File**: `src/lib/errors.ts`

**Intent**: Add the three new strings next to the other created-link strings in `SHARE_COPY`.

**Contract**: `SHARE_COPY.copyLink = "Kopiuj link"`, `SHARE_COPY.copied = "Skopiowano"`, `SHARE_COPY.copiedStatus = "Link skopiowany do schowka."` (exact characters, Polish diacritics, final period only on `copiedStatus`).

#### 2. Pinning test

**File**: `src/lib/errors.test.ts`

**Intent**: Pin the three strings in the existing `share copy` describe block, with a comment that a native-speaker read is pending.

**Contract**: one `it` asserting `{ copyLink, copied, copiedStatus }` equals the exact strings above.

#### 3. Created-link page

**File**: `src/pages/summary/share.astro`

**Intent**: Under the read-only field, render a hidden full-width primary button (copy icon + `SHARE_COPY.copyLink`, `data-copied-label`/`data-copied-status` from the constants, a check icon hidden until success) and an empty visually hidden `role="status"` region; add a processed `<script>` that unhides the button only when the clipboard API is available, selects the field's value on focus, copies on click, shows the copied state on success and focuses + selects the field on failure.

**Contract**: the button's visible text sits in its own `<span data-copy-label>` next to the two icons (copy icon, check icon), so success swaps only the span text and toggles the icons and never overwrites the button's `textContent`; the script holds no user-facing string literals (labels come from `data-*`), which also keeps `copy-scan.repo.test.ts` green; `#share-link` stays `readOnly` with the URL as `value`; button `type="button"`, `hidden` in server HTML, classes via `cn(buttonVariants(...), ...)`; status region `role="status"` + `sr-only`, empty in server HTML; icons `aria-hidden`; script uses only `navigator.clipboard.writeText`, DOM reads of the field and DOM writes to the button/status; no storage, network, logging or history APIs.

#### 4. Repo guard

**File**: `src/lib/share-link-copy.repo.test.ts` (new, pattern of `entry-screens.repo.test.ts`)

**Intent**: Prove from source that the fallback and privacy rules hold, because there is no browser test.

**Contract**: reads `src/pages/summary/share.astro`; asserts the `#share-link` input is `readOnly`; the copy button carries `hidden` and `type="button"`; the page renders `SHARE_COPY.copyLink`/`copied`/`copiedStatus` via constants (no literal Polish copy strings); the `<script>` block contains `navigator.clipboard.writeText` and none of `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `fetch(`, `XMLHttpRequest`, `sendBeacon`, `console.`, `history.`, `location.`, `postMessage`. Weaken check: temporarily add `console.log` to the script and confirm the test fails (recorded in `decisions.md`).

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new pin test and `share-link-copy.repo.test.ts` (colour and copy scans stay green)
- Repo guard turns red when a `console.log` is added to the script (recorded, then reverted)
- `npm run lint` passes
- `npx astro check` passes with no new errors
- `npm run build` passes
- Built CSS hides `[hidden]` with `display: none !important` (grep in `dist/`, tolerant of minification: `display:none!important` next to a `[hidden]` selector)
- Server HTML of the created-link page (POST via the harness or curl on port 4391) contains the button with `hidden`, an empty `role="status"` region and the read-only field with the URL

#### Manual Verification:

- In a browser at 360 px and desktop, light and dark: "Kopiuj link" appears under the field, copies the link, switches to "Skopiowano" with a check icon; a screen reader announces "Link skopiowany do schowka."
- With JavaScript disabled: no button is shown; the field can be selected and copied by hand
- With clipboard permission denied (or in a non-secure context): pressing the button leaves "Kopiuj link", shows no error, and focuses the field with the whole link selected; focusing the field selects the whole link
- DevTools: no new storage entries, network requests or console output when copying
- Native-speaker read of "Kopiuj link", "Skopiowano", "Link skopiowany do schowka."

---

## Phase 3: After capture and proof

### Overview

Prove that only the intended text was added, and run every gate.

### Changes Required:

#### 1. After capture and diff

**File**: `context/changes/share-link-copy/baseline/after/`

**Intent**: Run the harness on the changed source and compare with "before" as sorted lines.

**Contract**: the only differences are one added `Kopiuj link` line in `summary-share-created` (`.main.txt` and `.page.txt`) and clock-minute expiry values; all other states identical. Result recorded in `decisions.md`.

#### 2. Gates and smoke

**Intent**: Run the full gate set and the smoke test against a preview on port 4391.

**Contract**: `npm test`, `npm run lint`, `npx astro check`, `npm run build`, `BASE_URL=http://localhost:4391 npm run smoke` against `npm run preview -- --port 4391`.

### Success Criteria:

#### Automated Verification:

- After capture: the only text differences are the added `Kopiuj link` line on `summary-share-created` and clock-minute expiry values
- `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass
- `npm run smoke` passes against the preview on port 4391
- `git diff --stat master` touches only `src/lib/errors.ts`, `src/lib/errors.test.ts`, `src/pages/summary/share.astro`, `src/lib/share-link-copy.repo.test.ts` and `context/` files

#### Manual Verification:

- NEEDS HUMAN CHECK rows from Phase 2 listed in `decisions.md` with exact steps and owner

---

## Testing Strategy

### Unit Tests:

- Pin the three new strings in `errors.test.ts`.
- `share-link-copy.repo.test.ts`: fallback field read-only, button hidden by default, constants used, no storage/network/logging APIs in the script.

### Integration Tests:

- Before/after text capture over the 7 summary states (wording proof).
- Smoke test against the preview.

### Manual Testing Steps:

1. Create a link on `/summary` (consent, 7 days); on `/summary/share` press "Kopiuj link"; paste elsewhere; the label reads "Skopiowano".
2. Repeat with the clipboard permission blocked: no error, field focused and selected.
3. Repeat with JavaScript disabled: no button; copy from the field by hand.
4. With a screen reader: the announcement "Link skopiowany do schowka." is read after pressing.

## Performance Considerations

None: a few lines of inline script on one page.

## Migration Notes

None.

## References

- Roadmap: `context/foundation/roadmap.md` S-50
- Design: `context/design/redesign-round-2/README.md` (decision 3, wording table), `prototype/r2-summary.jsx:55-63`
- Prior slice: `context/archive/2026-10-31-summary-share-r2/` (plan, decisions, capture harness)
- Script pattern: `src/pages/summary.astro:255-278`
- Lessons: `context/foundation/lessons.md` (cn() merge, NEEDS HUMAN CHECK, wording-frozen slices)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline capture

#### Automated

- [x] 1.1 "Before" captured for all 7 states from unmodified source (`git status --short src/` empty at capture time) — 39ae8a5
- [x] 1.2 Every synthetic capture account deleted (harness exits 0) — 39ae8a5

### Phase 2: Copy button, constants and guards

#### Automated

- [x] 2.1 `npm test` passes, including the new pin test and `share-link-copy.repo.test.ts` (colour and copy scans stay green) — 39ae8a5
- [x] 2.2 Repo guard turns red when a `console.log` is added to the script (recorded, then reverted) — 39ae8a5
- [x] 2.3 `npm run lint` passes — 39ae8a5
- [x] 2.4 `npx astro check` passes with no new errors — 39ae8a5
- [x] 2.5 `npm run build` passes — 39ae8a5
- [x] 2.6 Built CSS hides `[hidden]` with `display: none !important` (grep in `dist/`, tolerant of minification: `display:none!important` next to a `[hidden]` selector) — 39ae8a5
- [x] 2.7 Server HTML of the created-link page (POST via the harness or curl on port 4391) contains the button with `hidden`, an empty `role="status"` region and the read-only field with the URL — 39ae8a5

#### Manual

- [ ] 2.8 In a browser at 360 px and desktop, light and dark: "Kopiuj link" appears under the field, copies the link, switches to "Skopiowano" with a check icon; a screen reader announces "Link skopiowany do schowka."
- [ ] 2.9 With JavaScript disabled: no button is shown; the field can be selected and copied by hand
- [ ] 2.10 With clipboard permission denied (or in a non-secure context): pressing the button leaves "Kopiuj link", shows no error, and focuses the field with the whole link selected; focusing the field selects the whole link
- [ ] 2.11 DevTools: no new storage entries, network requests or console output when copying
- [ ] 2.12 Native-speaker read of "Kopiuj link", "Skopiowano", "Link skopiowany do schowka."

### Phase 3: After capture and proof

#### Automated

- [x] 3.1 After capture: the only text differences are the added `Kopiuj link` line on `summary-share-created` and clock-minute expiry values — 39ae8a5
- [x] 3.2 `npm test`, `npm run lint`, `npx astro check`, `npm run build` pass — 39ae8a5
- [x] 3.3 `npm run smoke` passes against the preview on port 4391
- [x] 3.4 `git diff --stat master` touches only `src/lib/errors.ts`, `src/lib/errors.test.ts`, `src/pages/summary/share.astro`, `src/lib/share-link-copy.repo.test.ts` and `context/` files — 39ae8a5

#### Manual

- [x] 3.5 NEEDS HUMAN CHECK rows from Phase 2 listed in `decisions.md` with exact steps and owner — 39ae8a5
