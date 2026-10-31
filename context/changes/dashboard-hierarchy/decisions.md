# Decisions — dashboard-hierarchy (S-47)

Unattended run. Questions the skills would have asked were answered with the "(Recommended)" option, or, where none was labelled, by least risk / reversible / smallest scope / existing repo pattern.

## Orchestrator decisions (taken before planning)

- plan — Section order → dose log + cycle status, then the meal plan with the protein target, rule and source, then the nausea toggle, then the dose history — orchestrator slice notes.
- plan — Safety notices (CYCLE_DISCLAIMER, LONG_GAP_WARNING, MEAL_PLAN_DISCLAIMER, PROTEIN_* constants) → visible in every state, never collapsed — orchestrator slice notes.
- plan — Wording → frozen; prove with a before/after text capture as in S-46 — orchestrator; this slice's roadmap Unknowns grant no wording change.
- plan — Environment → dev server port 4331, shared local Supabase only (never start/stop/reset), `.dev.vars` from `npx supabase status` if missing — orchestrator.

## Auto-answered planning questions

- plan — Complexity assessment / question budget → LOW–MEDIUM, recommended budget; every remaining decision was settled from the code and the design export (settled-input exception) — one page, presentational only, no data or API change.
- plan — Do the prototype's three cycle states map to existing app states? → yes: Due today = `due_today`, Missed window = `missed`, Long gap = `longGap` (and `overdue` as in the app); no rule added — `r2-dash.jsx:22-40` uses the same arithmetic as `doseCycleStatus` (`cycle.ts:23-50`). Not SLICE BLOCKED.
- plan — Meaning of "safety notices visible in every state" → keep today's render conditions; never inside `<details>`, never `data-skeleton` — showing a notice in a state where it is absent today would add page text and break the frozen wording; the prototype has the same conditions.
- plan — Nausea control → keep the auto-submitting checkbox and its label; move it to directly after the plan card — the prototype's `role="switch"` adds new strings ("włączone"/"wyłączone").
- plan — "Popraw tę dawkę" `<details>` in the cycle card → keep it, move it below the notices — the brief says "same content as today"; the notices now follow the status directly.
- plan — "Posiłki na dziś" → same element and position — smallest change; promoting it to a heading above the disclaimer would change the reading order with no requirement behind it.
- plan — Weight prompt position → after the dose row (the slot the plan would take) — the prompt is about the plan; the dose log is first.
- plan — Breakpoint → container query at 860 px of content width (prototype `.pg`/`.g2`/`.plan-in`) — a viewport `md:` breakpoint gives two cramped columns next to the 248 px side nav.
- plan — Page max width → 920 px (prototype `.pg`) — layout only.
- plan — DOM order vs CSS reordering → DOM order equals visual order — phone, desktop and screen-reader order agree.
- plan — Wording proof method → S-46 harness adapted to 14 dashboard states; sorted `<main>` line multiset identical before/after + ordered diff for the record — reordering changes line order, but no line may change.
- plan — Order/notice guard → new `src/lib/dashboard-hierarchy.repo.test.ts` with a recorded red run — lesson "Pin required clinical disclaimer wording", applied to placement; follows `app-shell.repo.test.ts`.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## Plan review (auto-triaged)

- plan-review — F1 (CRITICAL, 920 px max width leaves 856 px content so the 860 px query never fires) → Fix in plan: `max-w-[984px]`, padding as today, manual threshold 1172 px — only option; verified by arithmetic (border-box, md:p-8).
- plan-review — F2 (WARNING, harness profile payloads unspecified) → Fix in plan: payloads documented — only option; verified against `src/pages/api/profile.ts` and `PROTEIN_GUARD.minWeightKg`.
- plan-review — Triage choice → "Triage findings" with every fix applied, no skips — unattended contract.

## NEEDS HUMAN CHECK

All need a browser; left unticked. Owner: browser user.

- 3.8 — Open /dashboard at 360 px, light and dark, account with weight 82.5 kg and a dose today. Check the order dose log → cycle card → plan → nausea toggle → history, the dose log is the first card under the header, touch targets unchanged, nothing hidden behind the bottom bar.
- 3.9 — At ≥1172 px viewport (248 px nav + 64 px padding + 860 px content): dose log and cycle card side by side; in the plan, protein box left, phase and meals right. Between 860 and 1172 px: single column.
- 3.10 — Log doses 7, 9, 13 and 22 days ago (one at a time): every notice visible without opening anything; "Popraw tę dawkę" sits below the notices.
- 3.11 — Tick "Mam dziś nudności…": plan greys while saving, after reload the plan is calm and the box ticked, toggle directly under the plan.

## FOLLOW-UP

- FOLLOW-UP: `PROTEIN_GUARD.capNote` cannot render with the current constants (1.2 g/kg is always below the 2.0 g/kg floor, `src/lib/services/protein.ts:59-65`); its placement is proved only in the source by the repo test.

## Implementation (auto-answered)

- implement — Exec mode → implement in this context (no delegation) — small single-page slice, lower handoff cost.
- implement — Phase 1 manual confirmation gate → none in plan; proceeded — no manual rows.
- implement — Roadmap S-47 flipped to in-progress; roadmap.md had pre-existing uncommitted edits, so it is NOT staged by this slice (orchestrator owns it).
- implement — Phase 1 evidence: before capture run 2026-10-31 (Warsaw), `BASE_URL=http://localhost:4331 node context/changes/dashboard-hierarchy/baseline/capture.mjs context/changes/dashboard-hierarchy/baseline/before --html`; 14 states, every account `delete … ok`; markers present (due-today, overdue, missed, long-gap, low-weight, doctor-advised).
- implement — Phase 2 break-check (recorded): moving `<DoseHistory` above `data-plan` turned the order test red; adding `CYCLE_DISCLAIMER.body` inside the edit `<details>` turned the "never inside a <details>" test red; both reverted (file diff-identical to the staged version).
- implement — Phase 2 gates: `npm test` 421 passed, `npm run lint` clean (after fixing 2 array-type errors in the new test), `npx astro check` 0 errors, `npm run build` ok, built CSS contains `@container (width>=860px …)`.

## Phase 3 evidence (2026-10-31, same Warsaw date as before)

- Before/after: `compare.mjs before after` exit 0; "multiset equal" in all 14 states (empty, weight-no-dose, dose-no-weight, on-track, success, error, due-today, overdue, missed, long-gap, nausea, low-weight, doctor-advised, two-doses). Figure lines (Dzień …, Termin następnej dawki, Opóźnienie, window/missed sentences, protein grams, basis line, meals) are inside the multiset check, hence identical. Ordered moves: dose log moved above plan; cycle card beside it; weight prompt after the dose row; nausea toggle moved out of the plan to after it; edit `<details>` moved after the notices.
- 3.4 — after HTML: data-dose-row < data-plan < data-nausea-form < "Historia dawek" in every state; no notice text in any `<details>`.
- 3.5 — `<body>` text outside `<main>` identical before/after in all 14 states.
- 3.6 — `npm run smoke` (port 4331) passed. 3.7 — npm test 421 passed, lint clean, astro check 0 errors, build ok.

## Implementation review (auto-triaged)

- impl-review — Proceed option → "Triage findings now" — unattended contract; report at `reviews/impl-review.md`, verdict APPROVED (0 critical, 0 warnings, 2 observations).
- impl-review — F1 (OBSERVATION, capture.mjs usage comment says port 4399) → Skip — observation; class not in lessons.md or another slice review.
- impl-review — F2 (OBSERVATION, repo test plan-end / skeleton walk-back heuristics) → Skip — observation; class not in lessons.md or another slice review (closest, polish-screen-copy F-scanner heuristic, is a different class: rendered-literal detection).
- impl-review — Accepted as risk → none; no finding depends on an external decision.
- impl-review — Gates re-run on final tree: `npm test` 421 passed, `npm run lint` clean, `npx astro check` 0 errors, `npm run build` ok; `compare.mjs before after` exit 0 (14 states). Manual 3.8–3.11 remain under NEEDS HUMAN CHECK.
