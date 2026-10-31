# Decisions — summary-share-r2 (S-49)

Unattended run. Questions the skills would have asked were answered with the "(Recommended)" option, or, without one, by least risk / reversible / smallest scope / existing repo pattern.

## Orchestrator decisions (taken before planning)

- plan — "Tworzenie linku..." → build it and list it under NEEDS HUMAN CHECK for a native-speaker read — orchestrator decision.
- plan — Scope → `/summary` screen view, share card, active-link list, created-link page (`src/pages/summary/share.astro`, screen view only); print view and `/shared/[token]` are S-51, "Kopiuj link" is S-50 — orchestrator decision.

## Auto-answered planning questions

- plan — Complexity assessment / question budget → MEDIUM, recommended budget — two pages and one shared component, presentational; one small script; no data, API or auth change.
- plan — Busy state "Tworzenie linku..." → inline script disables only the submit button and swaps its label from `data-busy-label={SHARE_COPY.creating}`, restored on `pageshow` — disabling the fieldset as the prototype does would drop `lifetime_days`/`consent` from the POST.
- plan — Three ASCII dots vs "…" → three ASCII dots, exactly as approved — the orchestrator approved this string; the native-speaker read may change it.
- plan — Consent check → keep native `required` + server redirect alert (no inline client validation from the prototype) — behaviour is frozen; smallest scope.
- plan — Second tap to end a link → keep native `<details>`/`<summary>` styled as an outline button (no JS `aria-expanded` button) — it works without JS, and behaviour and aria-label stay the same.
- plan — Error/success notices → keep the top query-string alerts; no in-card create-fail alert or retry buttons — smallest scope; the README lists retry buttons as removed after review.
- plan — Two-column split → container query at 860 px content width (prototype `@container`), share column first in the DOM — follows the prototype's `.g2.w75` + `.rev`. — SUPERSEDED by the plan-review decision below: share column is first and on the left, no `.rev`.
- plan — `SummarySections.astro` (shared with `/shared/[token]`) → restyle its classes here — part of the summary screen; the prototype's `R2Sections` is shared the same way; the `shared` capture must show the text unchanged.
- plan — Once-notice on the created-link page → `Alert variant="warning"` with `role="note"`, the `onceNote` string unchanged (not split into bold title + body) — keeps the wording byte-identical and meets the warning colour rule.
- plan — Select-on-focus of the link field → not added — belongs with S-50's copy feature (README decision 3).
- plan — Wording proof → adapt the S-46 `capture.mjs` to 7 summary states on port 4351 — follows the S-46 pattern.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## NEEDS HUMAN CHECK

Not verified (browser/native speaker needed); rows left unticked in plan.md:

- 2.7 (browser user): open `/summary` at 360 px, light and dark: order header, share card, active links, disclaimer, sections; lifetime tiles in one row; no horizontal scroll.
- 2.8 (browser user): at >= 1200 px two columns (share + active links left, sections right); Tab from header goes share form -> active links -> sections; "Zakończ link" opens a muted panel and its button ends the link.
- 2.9 (browser user): "Utwórz link" with consent shows "Tworzenie linku..." on a disabled button; without consent the browser blocks and the button stays; Back restores "Utwórz link".
- 2.10 (browser user): print preview of `/summary`: no shell, share column or header buttons; one column.
- 3.6 (browser user): `/summary/share` (create a link) at 360 px and desktop, light and dark: monospace field, expiry line, warning notice with icon, back button with icon.
- 3.7 (browser user): `/shared/<token>` section cards with the new section style, light and dark.
- 3.8 (native speaker): "Tworzenie linku..." (three dots vs "…").

## FOLLOW-UP

- FOLLOW-UP: the prototype's inline consent error under the checkbox (`r2-summary.jsx:24`) would replace the top `share_consent_required` alert. This is a behaviour change for a separate, user-approved change.

## Plan review (10x-plan-review)

- plan-review — Focus order vs prototype column placement (lead's note, WCAG 2.4.3) → source order = visual order at every width: share column first in DOM and visually first (left column 5fr on desktop, `.g2.w57`), no `order-*` classes; prototype's right-hand share column (`.g2.w75` + `.rev`) not copied — safest for keyboard users, smallest change; lead explicitly allowed it.
- plan-review — Container-query threshold wording "~1108 px viewport" → corrected to ~1170 px (content box excludes `px-8` padding); manual desktop checks use ≥ 1200 px — avoids a false failure at the threshold.
- plan-review — Pin the focus-order rule in `summary.repo.test.ts` (share column before `<SummarySections`, no `order-` class) → added — cheap automated guard.

## Implementation (10x-implement)

- implement — Exec mode for each phase → implement in this context — autonomous run after a network interruption; keeps edits visible and avoids re-reading source in subagents (smallest handoff risk).
- implement — Roadmap S-49 flipped to in-progress in the working tree; roadmap.md had pre-existing uncommitted edits (planning) so it is NOT staged.
- phase 1 — Before capture 2026-10-31 (Europe/Warsaw), `git status --short src/` empty, dev server port 4351, all 6 account deletes "ok", 7 states (6 + shared) captured.

## Verification evidence (implementation)

- 2.5 — `after/summary.html` (account with active link): `data-busy-label="Tworzenie linku..."` x1, `<details` x1, `/shared/` x0, `print:hidden` x7.
- 2.6 / 3.3 — curl: POST `/summary/share` with consent → 200 + `Cache-Control: no-store` + `Referrer-Policy: no-referrer`; without consent → 302 `/summary?error=share_consent_required`; created page has `role="note"` once-notice and no `role="alert"`.
- 3.1 / 3.2 — before/after capture (2026-10-31, port 4351, 7 states, all accounts deleted). Text compared as sorted lines: the only differences are clock-minute values (before 23:31, after 23:34): `summary` "31 października 2026 23:31", "7 listopada 2026 23:31", "Zakończ link z dnia 31 października 2026 23:31"; `summary-share-created` "Link działa do: 7 listopada 2026 23:31"; `shared` "Link ważny do: 7 listopada 2026 23:31". `shared` otherwise identical.
- LINE ORDER (not wording) changes on `/summary` by design: "Wygenerowano" now sits under the header, and the disclaimer moves after the share column (share column first for focus order). All sorted lines equal.
- Harness fix: first `after` capture exposed a regex bug in `strip()` (a `>` inside a class attribute, from `has-[>svg]`); fixed in `capture.mjs`, and `restrip.mjs` re-derived `before/*.txt` from the saved HTML (the before HTML is unchanged).
- 3.5 — `BASE_URL=http://localhost:4351 npm run smoke`: all steps passed.
- FOLLOW-UP: prototype's `R2Sections` hint count in `astro check` (15 hints from `context/design` prototype files) is pre-existing, not from this slice.
- Autonomy note: one Bash call (with `rm -rf` of the generated `after/` dir) was denied; redone without deleting.

## Implementation review (10x-impl-review)

- impl-review — Triage rule applied → 0 CRITICAL; F1 (WARNING, LOW) fixed (decisions.md line 18 annotated as superseded); F2/F3 (OBSERVATION) skipped — F2's class is already in lessons.md and followed, F3 has no class match. Nothing accepted as risk. Verdict APPROVED.
- impl-review — Gates re-run: npm test 405/405, lint 0 errors, astro check 0 errors, build complete.
