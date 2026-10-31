# Decisions — share-link-copy (S-50)

## Orchestrator decisions (from the slice notes)

- plan — "Kopiuj link", "Skopiowano", "Link skopiowany do schowka." → build them as `SHARE_COPY` constants with a pinning test; list for a native-speaker read — orchestrator decision.
- plan — Copy failure → no error state; the read-only field stays as the fallback — orchestrator decision.
- plan — Privacy → the copy code must not store, log, send or persist the link — orchestrator decision.

## Auto-answered planning questions

- plan — Complexity assessment → LOW, 0 substantive questions (settled-input exception: slice notes, README decision 3 and S-49 plan settle every product decision) — (Recommended).
- plan — Mechanism → processed Astro `<script>` with `data-*` labels, not a React island — follows `src/pages/summary.astro:255-278` pattern, smallest scope.
- plan — Button without JS / without clipboard API → render `hidden`, unhide on feature detection — no dead control; field stays the fallback.
- plan — Refused copy → focus and select the field, no message, label unchanged — least invention, matches "leave the field as the fallback".
- plan — Select-on-focus → add as a JS enhancement (plain HTML cannot select on focus; without JS the field is still selectable by hand) — S-49 deferred it to S-50 (`context/archive/2026-10-31-summary-share-r2/decisions.md:21`).
- plan — Reset "Skopiowano" after a timeout → no — prototype has none, smallest scope.
- plan — `execCommand("copy")` fallback → no — deprecated API, field fallback is required anyway.
- plan — Privacy proof → repo test that scans the page `<script>` for storage/network/logging/history APIs — no browser tests in repo; enforceable in CI.
- plan — Wording proof → reuse S-49 `capture.mjs` (7 states) on port 4391; expected diff is one added `Kopiuj link` line — follows S-46/S-49 pattern.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## Plan review (2026-11-01, quick-deep hybrid: claims verified by direct grep/read, no sub-agent)

Grounding: 10/10 paths ✓, symbols ✓ (`SHARE_COPY`, `buttonVariants`, `summary.astro` script pattern), brief↔plan ✓, Progress↔Phase ✓. Verdict: REVISE → SOUND after fixes.

- plan-review — F1 (WARNING) re-announce on second press: synchronous clear+set is coalesced by screen readers → clear, then set in `requestAnimationFrame`; async handler with try/catch → applied (safer, no new timer UI).
- plan-review — F2 (WARNING) label element unspecified; `textContent` swap would wipe the icons → label in `<span data-copy-label>`, script has no literals (also keeps copy-scan green) → applied.
- plan-review — F3 (OBSERVATION) `dist/` grep for `display: none !important` fails on minified CSS → grep made minification-tolerant → applied.
- plan-review — F4 (OBSERVATION) select-on-focus on iOS → `select()` plus `setSelectionRange` → applied.

## Implementation (2026-11-01, unattended)

- implement — Exec mode (delegate vs in context) → in context — smallest scope for a LOW slice (Recommended-equivalent).
- implement — Roadmap flip S-50 → in-progress; roadmap.md was already dirty, so the flip stays in the working tree and is NOT staged — per skill rule.
- implement — Phase commit "unrelated dirty paths" prompt → continue, stage only planned set (Recommended).
- implement — Commit message approval → approve as proposed (Recommended).
- implement — Manual confirmation gate → not waited on; manual rows left unticked and listed below (autonomy contract).
- implement — Astro 7 dev/preview daemonize, so `npm run dev -- --port 4391` was stopped with `astro dev stop` / `astro preview stop` (own pid only).
- ADAPT — `Check` icon hidden via `className="hidden"` (Lucide React has no `class`/`hidden` prop in astro check); script toggles the `hidden` class. Copy button uses `class:list={cn(...)}` as the page already does for the back link (eslint astro/prefer-class-list-directive).

### Phase 1 evidence

- Capture date (Europe/Warsaw): 2026-11-01. `git status --short src/` empty at capture time. Before: 21 files (7 states x main/page/html); harness deleted all synthetic accounts.

### Phase 2 evidence

- 2.1 `npm test`: 29 files, 449 tests pass (new pin test + `share-link-copy.repo.test.ts`; colour/copy scans green).
- 2.2 Weaken check: inserted `console.log("x");` into the page script → `share-link-copy.repo.test.ts` "passes the link only to the clipboard" went red (`console.`); file restored from a copy.
- 2.3 lint 0 errors/warnings. 2.4 `astro check` 0 errors (15 pre-existing hints). 2.5 build OK.
- 2.6 built CSS contains `[hidden]:where(:not([hidden=until-found])){display:none!important`.
- 2.7 Server HTML of the created-link page (harness capture, dev server 4391): `<button type="button" id="share-copy" hidden … data-copied-label="Skopiowano" data-copied-status="Link skopiowany do schowka.">`, `<p id="share-copy-status" role="status" class="sr-only"></p>`, and the read-only field (`readOnly`) with the URL.

### Phase 3 evidence

- 3.1 Sorted-line diff before/after: only differences are one added `Kopiuj link` line in `summary-share-created` (`.main.txt` and `.page.txt`) and clock-minute values (`00:14` → `00:17/00:18`) in `shared`, `summary`, `summary-share-created`. `summary-empty`, `summary-share-failed`, `summary-consent`, `summary-revoked` identical.
- 3.2 `npm test`, lint, `astro check`, build pass.
- 3.3 `npm run smoke` against preview on 4391: all steps PASS except the 2 known S-48 `/timeline` steps ("timeline lists doses and the nausea day", "timeline lists the weight entry") — known regression fixed separately by the orchestrator; `scripts/smoke.mjs` not edited. Smoke ends by deleting its account (passed).
- 3.4 `git diff --stat master` limited to `src/lib/errors.ts`, `src/lib/errors.test.ts`, `src/pages/summary/share.astro`, `src/lib/share-link-copy.repo.test.ts` and `context/` (roadmap.md status flip is in `context/`).

## NEEDS HUMAN CHECK

Owner: browser user unless noted. Link is shown once, so create a fresh one on `/summary` (consent, 7 days).

- 2.8 Browser, 360 px and desktop, light and dark: on `/summary/share` "Kopiuj link" appears under the field; press it, paste elsewhere → link matches; label becomes "Skopiowano" with a check icon; with a screen reader "Link skopiowany do schowka." is read, and again on a second press.
- 2.9 JavaScript disabled: no button is shown; select and copy the field by hand.
- 2.10 Clipboard permission denied (or non-secure context, e.g. plain http on a LAN IP): press the button → label stays "Kopiuj link", no error, field focused with the whole link selected; focusing the field selects the whole link.
- 2.11 DevTools while copying: no new storage entries, network requests or console output.
- 2.12 Native speaker (owner: user): read "Kopiuj link", "Skopiowano", "Link skopiowany do schowka."
- 3.5 This list.

## FOLLOW-UP

- None found in scope.

## Implementation review (2026-11-01, unattended)

- impl-review — Proceed option (triage now / later / done) → Triage now (Recommended) — verdict APPROVED, 0 critical, 0 warnings, 3 observations.
- impl-review — F1, F2, F3 (OBSERVATION, LOW) → SKIPPED — none matches a class in lessons.md or another slice's review; F2 is browser-only and already under NEEDS HUMAN CHECK 2.10.
- impl-review — Gates re-run: npm test 449 pass, lint clean, astro check 0 errors, build OK.
- impl-review — roadmap.md S-50 status flip left unstaged in the working tree (pre-existing, orchestrator-owned).
