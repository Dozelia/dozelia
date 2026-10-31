# Dashboard in its new hierarchy (S-47) — Plan Brief

> Full plan: `context/changes/dashboard-hierarchy/plan.md`

## What & Why

This slice rebuilds `/dashboard` in the round 2 order: the dose log and cycle status first, then today's meal plan with the protein target, rule and source, then the nausea toggle, then the dose history (MS-02). Today the most-used action (logging a dose) sits below the whole meal plan on a phone, and the nausea toggle is buried inside the plan. Wording and figures stay byte-identical, and the slice uses only the app's real constants (MS-07).

## Starting Point

`src/pages/dashboard.astro` is a two-column grid inside the S-46 `AppShell`. The cycle card and the plan sit in row 1. The "Zapisz kolejną dawkę" form and the history sit in row 2. The nausea checkbox is inside the plan card, before the meals. The cycle logic (`doseCycleStatus`) already has the states the prototype shows.

## Desired End State

On a phone, the page reads as follows: header and alerts → dose log + cycle card → weight prompt (if no weight) → plan (disclaimer, protein target and notes, phase, meals) → nausea toggle → history. With ≥860 px of content, the dose log and the cycle card sit side by side, and the plan puts the protein box beside the meals. Every safety notice is visible in every state and never sits in a collapsible.

## Key Decisions Made

| Decision                        | Choice                                                                                                                        | Why (1 sentence)                                                                                                | Source                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Prototype cycle states          | Due today → `due_today`, Missed window → `missed`, Long gap → `longGap` (overdue too)                                         | The prototype uses the same arithmetic as `doseCycleStatus`, so no new rule is needed.                          | Plan (roadmap Unknown) |
| Notice conditions               | Unchanged (`CYCLE_DISCLAIMER` when not on track, `LONG_GAP_WARNING` on long gap, `MEAL_PLAN_DISCLAIMER` in goal and withheld) | "Visible in every state" means never collapsed or skeletoned, not shown in new states, which would add wording. | Plan                   |
| Nausea control                  | Keep the auto-submitting checkbox, moved to after the plan                                                                    | The prototype's switch adds new strings ("włączone"/"wyłączone").                                               | Plan                   |
| "Popraw tę dawkę" in cycle card | Keep, moved below the notices                                                                                                 | Same content as today. The notices now follow the status directly.                                              | Plan                   |
| "Posiłki na dziś"               | Same element and position (above the meals)                                                                                   | Promoting it to a plan heading would change the reading order and structure for no gain.                        | Plan                   |
| Breakpoint                      | Container query at 860 px of content (prototype `.pg`/`.g2`)                                                                  | A viewport `md:` rule gives cramped columns next to the 248 px side nav.                                        | Plan                   |
| DOM order                       | DOM order = visual order, no CSS reordering                                                                                   | Phone, desktop and screen-reader order agree.                                                                   | Plan                   |
| Proof                           | 14-state capture, sorted `<main>` lines identical before/after, plus a repo test pinning order and notice placement           | Follows S-46. Reordering changes line order but must not change any line.                                       | Plan                   |

## Scope

**In scope:** order and layout of `dashboard.astro`; one main `DoseLogForm`; a new `dashboard-hierarchy.repo.test.ts`; capture and compare scripts under the change folder.

**Out of scope:** any wording, logic, query, API, token, shell or navigation change; restyling `DoseLogForm`/`DoseHistory`; the prototype's switch, hints and status text; skeleton redesign.

## Architecture / Approach

The work is a single-file template restructure with containers marked (`data-dose-row`, `data-cycle`, `data-plan`, `data-nausea-form`) and Tailwind 4 container queries at 860 px. A source-level repo test pins the order and the notice placement. A harness adapted from S-46 proves that the text of every dashboard state is unchanged as a line multiset.

## Phases at a Glance

| Phase                         | What it delivers                                                      | Key risk                                                               |
| ----------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1. Before capture             | Harness + compare script + 14-state baseline from unmodified `src/`   | Missing a branch (withheld, long gap) leaves part of the page unproved |
| 2. Dashboard in the new order | Restructured page + repo test with a recorded red run                 | Breaking the nausea busy script or duplicate form ids                  |
| 3. After capture and proof    | Multiset-equal capture, gates, smoke; browser rows listed for a human | Capturing across a Warsaw day boundary makes every figure differ       |

**Prerequisites:** S-46 merged; local Supabase at 127.0.0.1:54321 (shared, never started or stopped here); dev server on port 4331.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- The protein cap note cannot occur with the current constants, so no state proves its placement at runtime. The repo test covers it in the source.
- The browser layout checks (360 px, ≥860 px, dark mode, nausea busy state) need a human.
- The design itself is "proposed" until the user's own prototype review is recorded (README).

## Success Criteria (Summary)

- A user on a phone sees the dose log and the cycle status first, and the toggle and history in the brief's order.
- Every dashboard state has exactly the same text lines and figures as before.
- No safety notice is ever hidden behind a toggle or skeleton.
