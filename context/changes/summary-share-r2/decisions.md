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
- plan — Two-column split → container query at 860 px content width (prototype `@container`), share column first in the DOM — follows the prototype's `.g2.w75` + `.rev`.
- plan — `SummarySections.astro` (shared with `/shared/[token]`) → restyle its classes here — part of the summary screen; the prototype's `R2Sections` is shared the same way; the `shared` capture must show the text unchanged.
- plan — Once-notice on the created-link page → `Alert variant="warning"` with `role="note"`, the `onceNote` string unchanged (not split into bold title + body) — keeps the wording byte-identical and meets the warning colour rule.
- plan — Select-on-focus of the link field → not added — belongs with S-50's copy feature (README decision 3).
- plan — Wording proof → adapt the S-46 `capture.mjs` to 7 summary states on port 4351 — follows the S-46 pattern.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## NEEDS HUMAN CHECK

(Filled in during implementation; see the plan's Progress manual rows 2.7–2.10 and 3.6–3.8.)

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
