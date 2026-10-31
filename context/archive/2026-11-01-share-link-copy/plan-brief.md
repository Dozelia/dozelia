# Copy the share link with one button — Plan Brief

> Full plan: `context/changes/share-link-copy/plan.md`

## What & Why

Roadmap slice S-50: on the created-link page `/summary/share`, the user can copy the newly created doctor link with one "Kopiuj link" button and see that it worked ("Skopiowano", announced as "Link skopiowany do schowka."). README decision 3 of redesign round 2 kept this feature; it is the only new behaviour in the milestone.

## Starting Point

S-49 restyled `/summary/share`: a card with a read-only monospace field holding the link, the expiry, a warning that the link is shown once, and a back button. There is no script on the page, no copy button and no select-on-focus.

## Desired End State

With JavaScript and a clipboard, a primary "Kopiuj link" button under the field copies the link, turns into "Skopiowano" with a check icon and is announced to screen readers. If the clipboard is missing or refused, or JavaScript is off, nothing breaks: the button is not shown (or stays as is, with no error), and the read-only field remains the way to copy by hand; with JavaScript, focusing it selects the whole link. The copy code never stores, logs or sends the link.

## Key Decisions Made

| Decision             | Choice                                                                                                  | Why (1 sentence)                                                                    | Source       |
| -------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------ |
| Mechanism            | Processed Astro `<script>` with labels in `data-*` attributes                                           | Matches `summary.astro`'s busy-state pattern; no React island needed for one button | Plan         |
| No-JS / no-clipboard | Button rendered `hidden`, unhidden only when `navigator.clipboard.writeText` exists in a secure context | No dead control; the field is the fallback                                          | Plan         |
| Copy refused         | No message; focus and select the field                                                                  | Slice notes forbid inventing an error state                                         | Orchestrator |
| Select-on-focus      | Added as JS enhancement on the field                                                                    | S-49 deferred it to this slice; HTML alone cannot select on focus                   | Plan         |
| "Skopiowano" reset   | None (stays until reload)                                                                               | Prototype has no reset; smallest scope                                              | Plan         |
| Strings              | `SHARE_COPY.copyLink/copied/copiedStatus`, pinned in `errors.test.ts`                                   | Orchestrator approved; lessons pin wording in constants                             | Orchestrator |
| Privacy proof        | Repo test bans storage/network/logging/history APIs in the page script                                  | No browser tests exist; source scan is enforceable in CI                            | Plan         |
| Wording proof        | Reuse S-49 capture harness on port 4391                                                                 | Expected diff is one added `Kopiuj link` line                                       | Plan         |

## Scope

**In scope:** three constants and their pin test; button, status region and script on `src/pages/summary/share.astro`; repo guard test; before/after capture.

**Out of scope:** `/summary`, share/revoke routes, services, database, `/shared/[token]`, shell/navigation/tokens; `execCommand` fallback; error or retry UI; existing wording.

## Architecture / Approach

Server HTML stays fully usable (read-only field). A small inline script enhances it: feature-detect clipboard → unhide button; click → `writeText(field.value)` → success sets label/icon and status text, failure focuses and selects the field. Labels come from `SHARE_COPY` via data attributes so the script holds no copy.

## Phases at a Glance

| Phase                                | What it delivers                                | Key risk                                                                 |
| ------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------ |
| 1. Baseline capture                  | "Before" text of 7 summary states               | Port/DB collisions with parallel slices (use 4391, never reset Supabase) |
| 2. Copy button, constants and guards | Feature + pin test + privacy/fallback repo test | `hidden` losing to `inline-flex` (verify in built CSS)                   |
| 3. After capture and proof           | Text diff and all gates green                   | Browser-only behaviour cannot be verified unattended                     |

**Prerequisites:** S-49 merged (it is); local Supabase running on 127.0.0.1:54321.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- Clipboard behaviour, screen-reader announcement and JS-off rendering need a human browser check.
- The three strings need a native-speaker read.

## Success Criteria (Summary)

- One press copies the link and says so; nothing breaks without JS or clipboard.
- The page text changes only by the added "Kopiuj link"; tests prove the link is not stored, logged or sent by the copy code.
