# Dashboard in its new hierarchy (S-47) Implementation Plan

## Overview

Rebuild `/dashboard` in the round 2 hierarchy (MS-02): the dose log and the cycle status first, then today's meal plan with the protein target, rule and source, then the nausea toggle, then the dose history. Use the app's real constants only (MS-07). The slice changes the order and layout of the page. Wording, figures and data are unchanged. A before/after text capture shows the same lines in every dashboard state, so nothing is added, removed or changed.

## Current State Analysis

`src/pages/dashboard.astro` (445 lines) sits inside `AppShell` (S-46). The page grid has two columns from `md`:

- **Left column, row 1:** header ("Panel", "Witaj, …"), the success and error alerts, the weight prompt, the first-dose `DoseLogForm` (only when there is no dose), and the cycle card. The cycle card holds the drug, the cycle day, the next-dose pill or the overdue/missed text, a `<details>` "Popraw tę dawkę" edit form, `LONG_GAP_WARNING` and `CYCLE_DISCLAIMER`.
- **Right column, rows 1–2:** the plan card (`data-plan`). It holds `MEAL_PLAN_DISCLAIMER`, the protein box (target, `proteinBasisText`, `PROTEIN_GUARD.capNote`, `PROTEIN_RULE` source and RDA, and the two `PROTEIN_CARD_NOTES`), **the nausea form (`data-nausea-form`)**, the phase label, "Posiłki na dziś" and the meals. In the withheld case it holds the disclaimer and the withheld message.
- **Left column, row 2:** the "Zapisz kolejną dawkę" `DoseLogForm` (when there is a dose), then `DoseHistory`.

On a phone the DOM order is: header → alerts → weight prompt → cycle → plan (with the nausea toggle inside it, before the meals) → dose log → history. So the most-used action (logging a dose) sits below the whole meal plan, and the toggle is buried inside the plan. This is the "dashboard has grown long" problem in `context/foundation/design-brief-redesign.md`.

### Key Discoveries:

- The cycle states map exactly onto existing app states. `doseCycleStatus` (`src/lib/services/cycle.ts:23-50`) returns `on_track | due_today | overdue | missed` plus `longGap` (`missedDoses >= 2`). The prototype's `R2Cycle` (`context/design/redesign-round-2/prototype/r2-dash.jsx:22-40`) uses the same arithmetic (`st = on/due/over/miss`, `gap = md>=2`). Its three highlighted states map as follows: "Due today" → `due_today`, "Missed window" → `missed`, "Long gap" → `longGap`. No new rule is needed. This resolves the roadmap Unknown.
- The prototype's notices have the same conditions as the app. `CYCLE_DISCLAIMER` shows when `state !== on_track` (`dashboard.astro:279`, `r2-dash.jsx:38`). `LONG_GAP_WARNING` shows on `longGap`. `MEAL_PLAN_DISCLAIMER` shows at the top of the plan in both the goal and the withheld case (`dashboard.astro:300`, `r2-dash.jsx:46`).
- The prototype renders the nausea control as a `role="switch"` button with new screen-reader strings ("włączone"/"wyłączone") (`r2-dash.jsx:58-62`). The app uses a checkbox that auto-submits to `/api/nausea` (`dashboard.astro:342-356`). Adopting the switch would add wording, so the app keeps its checkbox.
- The prototype drops the "Popraw tę dawkę" `<details>` from the cycle card. The app keeps it (`DOSE_EDIT_COPY`, the dose-edit slice), because the brief requires the "same content as today".
- The protein cap (`PROTEIN_GUARD.capNote`) cannot trigger with the current constants (1.2 g/kg rounded is always below the floor of 2.0 g/kg, `src/lib/services/protein.ts:59-65`). Its conditional render stays, but no capture state can show it.
- The prototype lays out the page with container queries on the page width (`r2.css:203-262`): `.pg` max 920 px; `.g2` two equal columns at ≥860 px of content; `.plan-in` puts the target on the left (6fr) and the phase and meals on the right (5fr) at ≥860 px. With the 248 px side nav (`AppShell.astro:62`, `--breakpoint-shell: 53.75rem` in `src/styles/global.css:149`), a viewport `md:` rule would give two cramped columns at 612 px of content. So the layout keys on the content width, not the viewport.
- The S-46 wording proof harness is `context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`. It signs up a synthetic account per state, captures the text of `<main>` and `<body>` one line per block element, masks the e-mail and deletes the account. It covers only `dashboard-empty` and `dashboard-with-dose`.
- `src/lib/color-scan.repo.test.ts:16` lists `src/pages/dashboard.astro`. The colour and copy scans walk every `.astro`, so a new hard-coded colour or English string fails `npm test`.
- `todayIso` already comes from `todayInWarsaw` (`dashboard.astro:53`) (lesson "Use todayInWarsaw"). The data loading stays untouched.

## Desired End State

On every width, `/dashboard` reads top to bottom as follows:

1. The header ("Panel", "Witaj, …") and the success and error alerts. These are unchanged and stay at the top.
2. **The dose log and the cycle status**: the `DoseLogForm` ("Zapisz dawkę" or "Zapisz kolejną dawkę") and the cycle card. They sit side by side when the content is at least 860 px wide, dose log first. Without a dose there is only the dose log.
3. The weight prompt, when there is no weight. It moves to the slot the plan would take.
4. **Today's meal plan**: `MEAL_PLAN_DISCLAIMER`, then the protein target with its rule, source, RDA and notes, then the phase label, "Posiłki na dziś" and the meals. The withheld case shows the disclaimer and the withheld message.
5. **The nausea toggle**: its own block directly after the plan, under the same condition as today (`proteinTarget.kind === "goal"`).
6. **The dose history.**

Inside the cycle card, the notices (`LONG_GAP_WARNING`, `CYCLE_DISCLAIMER`) come directly after the status text. The "Popraw tę dawkę" `<details>` moves to the end of the card. No safety notice (`CYCLE_DISCLAIMER`, `LONG_GAP_WARNING`, `MEAL_PLAN_DISCLAIMER`, `PROTEIN_RULE` source and RDA, `PROTEIN_CARD_NOTES`, `PROTEIN_GUARD` messages and the withheld messages) sits inside a `<details>` or any other collapsible element, or carries `data-skeleton`.

Verification:

- For every captured dashboard state, the sorted multiset of `<main>` text lines before and after is identical. So the wording, cycle day, next-dose date, overdue/missed text, protein grams, basis text and meals are byte-identical. The ordered diff shows only moved blocks.
- A repo test pins the section order and the "notices not collapsible" rule in the source.

## What We're NOT Doing

- No wording change of any kind. The prototype's text is not used: no `role="switch"` strings, no "Wybierz lek." hint, no "Zapisano." status, and no move of "Posiłki na dziś" to a plan heading above the disclaimer.
- No change to the cycle, protein, meal-plan or nausea logic, to the queries, or to the API routes. No new cycle state or rule.
- No new feature: the dose edit/delete stays in `DoseHistory` as it is, and the history row layout is unchanged.
- No change to `src/layouts/AppShell.astro`, `src/lib/navigation.ts`, the shell tokens or `src/styles/global.css` tokens. No new token.
- No restyle of `DoseLogForm.astro` or `DoseHistory.astro` beyond what the page placement needs. Neither component's markup is edited.
- No skeleton/loading redesign. The existing `[aria-busy] [data-skeleton]` rules and the submit script stay as they are.
- No fix for pre-existing wording-rule issues found on the page. Following the lesson, these go to FOLLOW-UP in `decisions.md`.

## Implementation Approach

1. Capture the "before" text of every dashboard state with a harness adapted from S-46, before touching `src/`.
2. Reorder and re-lay out `dashboard.astro` in one pass. The DOM order equals the reading order (no CSS `order`/grid placement that reorders), so phone, desktop and screen readers agree. Use container queries on the page wrapper for the 860 px content breakpoint, as in the prototype. Add a repo test pinning the order and the notice placement.
3. Capture "after" on the same calendar day (the dates in the text are relative to today), compare the line multisets per state, and run every gate plus the smoke test.

## Critical Implementation Details

- **Same-day capture.** The cycle day, next-dose date and "Opóźnienie" lines are computed from today's Warsaw date and the dose dates the harness posts relative to that date. Run the before and after captures on the same Warsaw date, or re-run both. A day boundary between them makes every figure differ for reasons unrelated to the slice.
- **One main dose form.** Today two `DoseLogForm` instances appear in different places ("Zapisz dawkę" without a dose, "Zapisz kolejną dawkę" with a dose). Render a single instance in the first row whose `submitLabel` and `defaultDrug` depend on `dose`. Keep the existing ids: the main form has no `idPrefix`, and the edit form keeps `idPrefix="edit-"`, so `<label for>` stays unique.
- **The nausea script still targets `[data-plan]`.** The inline script marks the plan card busy when the nausea form submits (`dashboard.astro:429-433`). Moving the form out of the card must keep `data-plan` on the plan card and `data-nausea-form` on the form, so the plan still greys out while the toggle saves.

## Phase 1: Before capture

### Overview

Build the dashboard-only capture harness and record the "before" text of every dashboard state from an unmodified `src/`.

### Changes Required:

#### 1. Capture harness

**File**: `context/changes/dashboard-hierarchy/baseline/capture.mjs`

**Intent**: Adapt the S-46 harness (`context/archive/2026-10-31-app-shell-navigation/baseline/capture.mjs`) to the dashboard only, with one synthetic, self-deleting local account per state. It must cover every branch of the page that this slice moves.

**Contract**: `BASE_URL=http://localhost:4331 node capture.mjs <out-dir> [--html]`, refusing non-local URLs as S-46 did. Each state writes `<name>.main.txt`, `<name>.page.txt` and, with `--html`, `<name>.html`. Doses are posted to `/api/doses` with `dose_date` = today minus N days (Warsaw), drug `ozempic` (cycle 7 days, window 5 days). Profiles are posted to `/api/profile` with `weight`, `goal_weight` (`75`) and, for `doctor-advised`, `doctor_advised_different_protein=1`; `low-weight` uses weight `45` (below `PROTEIN_GUARD.minWeightKg` 50, above the 30 kg validation floor). States:

| State            | Setup                                                                        | Branch covered                                     |
| ---------------- | ---------------------------------------------------------------------------- | -------------------------------------------------- |
| `empty`          | nothing                                                                      | no dose, no weight, first dose form, weight prompt |
| `weight-no-dose` | profile 82.5 kg                                                              | no dose, no prompt, no plan                        |
| `dose-no-weight` | dose today                                                                   | cycle card, weight prompt, no plan                 |
| `on-track`       | profile + dose today                                                         | on_track, goal plan, meals, toggle, history        |
| `success`        | as on-track, GET `/dashboard?success=1`                                      | success alert                                      |
| `error`          | as on-track, GET `/dashboard?error=not_signed_in` (or another existing code) | error alert                                        |
| `due-today`      | profile + dose 7 days ago                                                    | due_today, CYCLE_DISCLAIMER                        |
| `overdue`        | profile + dose 9 days ago                                                    | overdue warning                                    |
| `missed`         | profile + dose 13 days ago                                                   | missed text                                        |
| `long-gap`       | profile + dose 22 days ago                                                   | longGap warning (+ overdue)                        |
| `nausea`         | on-track + POST `/api/nausea` `nausea=1`                                     | nausea plan, checked toggle                        |
| `low-weight`     | profile 45 kg + dose today                                                   | withheld (low weight)                              |
| `doctor-advised` | profile 82.5 kg with `doctor_advised_different_protein=1` + dose today       | withheld (opt-out)                                 |
| `two-doses`      | profile + doses 8 and 1 days ago                                             | history with two rows and nausea counts            |

**File**: `context/changes/dashboard-hierarchy/baseline/compare.mjs`

**Intent**: Give the proof one command: for each state, check that the sorted line multisets of `before/<s>.main.txt` and `after/<s>.main.txt` are equal, and print the ordered diff for the record.

**Contract**: `node compare.mjs <before-dir> <after-dir>` exits non-zero if any state's multiset differs or a state is missing on either side.

#### 2. Local environment

**File**: `.dev.vars` (gitignored, only if missing)

**Intent**: Let the dev server reach the shared local Supabase. Create the file from `npx supabase status -o env` (SUPABASE_URL, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY) without printing the values. Never start, stop or reset Supabase.

**Contract**: Dev server on port 4331 only (`npm run dev -- --port 4331`).

### Success Criteria:

#### Automated Verification:

- `git status --short src/` is empty when the before capture runs
- `node context/changes/dashboard-hierarchy/baseline/capture.mjs context/changes/dashboard-hierarchy/baseline/before --html` exits 0, writes all 14 states, and every synthetic account is deleted (log shows `delete … ok` for each)
- Each cycle state shows its marker in `before/`: `due-today` contains "Termin następnej dawki: dziś", `overdue` contains "Opóźnienie:", `missed` contains "już minęło", `long-gap` contains the `LONG_GAP_WARNING` text, and `low-weight`/`doctor-advised` contain their withheld messages

#### Manual Verification:

- None (the capture is the evidence; it is recorded in `decisions.md` with the capture date)

**Implementation Note**: After automated verification passes, record the capture date and the harness command in `decisions.md`, then continue.

---

## Phase 2: Dashboard in the new order

### Overview

Restructure `src/pages/dashboard.astro` into the new hierarchy and layout, and pin the order and the notice placement with a repo test.

### Changes Required:

#### 1. Page structure and layout

**File**: `src/pages/dashboard.astro`

**Intent**: Replace the two-column grid that splits the dose log from the cycle card with a single-column flow in reading order. Mark the containers so the test and the capture can find them. Leave the frontmatter data logic as it is, except for removing what becomes unused.

**Contract**:

- `<main>`: single column, padding and gap as today (`px-4 py-5 gap-4`, `md:p-8 md:gap-6`). The prototype's 920 px `.pg` is a content width, but `<main>` is border-box, so with `md:p-8` the class must be `max-w-[984px]` (920 + 2 × 32 px padding). A plain `max-w-[920px]` leaves 856 px of content, and the 860 px query would never match. `<main>` is the container-query container (Tailwind 4 `@container`); `@min-[860px]` measures its content box.
- Order of children: header → success/error alerts → `data-dose-row` (the main `DoseLogForm` + the cycle card `data-cycle`; two equal columns at `@min-[860px]`, dose log first) → weight prompt → plan card `data-plan` → nausea form `data-nausea-form` → `DoseHistory`.
- One main `DoseLogForm`: `submitLabel = dose ? "Zapisz kolejną dawkę" : "Zapisz dawkę"`, `defaultDrug = dose?.drug`.
- Cycle card inner order: drug, cycle day and status (pill / overdue alert / missed text), `LONG_GAP_WARNING`, `CYCLE_DISCLAIMER`, then the "Popraw tę dawkę" `<details>`. The render conditions stay unchanged.
- Plan card inner order: `MEAL_PLAN_DISCLAIMER` (full width), then the protein box. The phase label, "Posiłki na dziś" and the meals sit in a grid that puts the protein box on the left (6fr) and the phase and meals on the right (5fr) at `@min-[860px]`. The withheld branch is unchanged. The nausea calm styling (`bg-secondary …`) stays as it is.
- The nausea form leaves the plan card unchanged in markup, label text, `onchange` auto-submit and `data-nausea-form`. It renders as a sibling directly after the plan card, only when `showPlan && proteinTarget?.kind === "goal"`.
- Every class merge uses `cn()` (lesson "Merge shared variant classes with overrides through cn()"). Only token colours are used (colour scan).

#### 2. Hierarchy repo test

**File**: `src/lib/dashboard-hierarchy.repo.test.ts`

**Intent**: Pin the slice's outcome so a later edit cannot silently move the dose log down or collapse a safety notice. This follows the `app-shell.repo.test.ts` pattern of reading source files.

**Contract**: The test reads `src/pages/dashboard.astro` (template part after the frontmatter) and asserts the following:

- (a) The first indexes of `<DoseLogForm`, `data-cycle`, `data-plan`, `data-nausea-form` and `<DoseHistory` are strictly increasing.
- (b) Each of `CYCLE_DISCLAIMER`, `LONG_GAP_WARNING`, `MEAL_PLAN_DISCLAIMER`, `PROTEIN_RULE.source`, `PROTEIN_RULE.referenceIntake`, `PROTEIN_CARD_NOTES.adjustedWeight`, `PROTEIN_CARD_NOTES.notReviewed`, `PROTEIN_GUARD.capNote` and `proteinTarget.message` appears in the template, and no occurrence lies between a `<details` and its matching `</details>`.
- (c) No element carrying one of those expressions has `data-skeleton`.

Prove the test catches a violation: temporarily move `CYCLE_DISCLAIMER` into the `<details>`, or the history above the plan, confirm the test turns red, then revert.

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including the new `dashboard-hierarchy.repo.test.ts`, the colour scan, the copy scan and the pinned notice tests (`cycle.test.ts`, `mealplan.test.ts`, `protein.test.ts`)
- The repo test turns red when `CYCLE_DISCLAIMER` is moved into the edit `<details>`, and when `<DoseHistory` is moved above `data-plan` (temporary local edits, reverted; recorded in `decisions.md`)
- `npm run lint` passes
- `npx astro check` reports 0 errors
- `npm run build` passes, and the built CSS contains the `@container` rule for the 860 px breakpoint

#### Manual Verification:

- None in this phase (see Phase 3)

**Implementation Note**: After automated verification passes, continue to Phase 3.

---

## Phase 3: After capture and proof

### Overview

Capture the "after" text with the same harness on the same Warsaw date, prove the wording and figures are unchanged, and run the full gate set and the smoke test.

### Changes Required:

#### 1. After capture and record

**File**: `context/changes/dashboard-hierarchy/baseline/after/` (generated), `context/changes/dashboard-hierarchy/decisions.md`

**Intent**: Produce the before/after evidence S-46 produced, and record it.

**Contract**: The same harness command with `after` as the output directory, then `node compare.mjs before after`. In `decisions.md`, record per state "multiset equal" plus a one-line summary of the ordered moves (e.g. "dose log moved above plan; nausea toggle moved after meals; edit details moved after notices").

### Success Criteria:

#### Automated Verification:

- `capture.mjs … after --html` exits 0 on the same Warsaw date as `before`, and every account is deleted
- `node compare.mjs before after` exits 0: the sorted `<main>` text lines are identical in all 14 states
- The figure lines are identical before/after in each state: "Dzień …", "Termin następnej dawki: …", "Opóźnienie: …", the overdue window sentence, the missed sentence, "<N>g", the protein basis line, and every meal line (covered by the multiset check; listed in `decisions.md`)
- In the after HTML, the order of `data-dose-row`/`data-cycle`, `data-plan`, `data-nausea-form` and "Historia dawek" is increasing in `on-track`, `nausea` and `two-doses`, and no notice text lies inside a `<details>` element in any state
- In every after state, `<body>` text outside `<main>` is identical to before (the shell is unchanged)
- `npm run smoke` passes against `BASE_URL=http://localhost:4331`
- `npm test`, `npm run lint`, `npx astro check` and `npm run build` are green on the final tree

#### Manual Verification:

- At 360 px, light and dark: the order is dose log → cycle card → plan → nausea toggle → history. The dose log is the first card under the header. Touch targets are unchanged. Nothing is clipped behind the bottom bar.
- At ≥1172 px viewport (248 px side nav + 64 px padding + 860 px content): the dose log and the cycle card sit side by side. In the plan, the protein box is on the left and the phase and meals are on the right. Between 860 px and 1172 px the layout is single-column.
- The cycle card in the due-today, overdue, missed and long-gap states (set up with past `dose_date`s): every notice is visible without opening anything, and "Popraw tę dawkę" sits below the notices.
- Toggling nausea greys the plan while saving, reloads with the calm plan and the checkbox ticked, and the toggle still sits directly under the plan.

**Implementation Note**: The manual rows need a browser. Leave them unticked and list them under NEEDS HUMAN CHECK in `decisions.md` with exact steps (lesson "List every unverifiable manual row").

---

## Testing Strategy

### Unit Tests:

- `src/lib/dashboard-hierarchy.repo.test.ts`: section order and notices outside collapsibles (with a recorded red run).
- The existing notice pins stay green unchanged.

### Integration Tests:

- The capture harness over 14 states, before/after, with the multiset compare (wording and figures byte-identical).
- `npm run smoke` (auth, dose and account-deletion flow still work).

### Manual Testing Steps:

1. `npm run dev -- --port 4331`, sign up on local Supabase, set weight 82.5 kg in the profile, log an Ozempic dose today: check the order at 360 px and at desktop width.
2. Delete that dose and log one 9 days ago: check that the overdue warning and the disclaimer are visible and that the edit details come after them.
3. Log a dose 22 days ago: check the long-gap warning.
4. Tick "Mam dziś nudności…": check the busy plan, the calm plan after reload, and the toggle position.

## Performance Considerations

None. The queries are untouched, and the change is markup and classes only.

## Migration Notes

None. No data or schema change.

## References

- Roadmap: `context/foundation/roadmap.md` S-47 (MS-02, MS-07)
- Design: `context/design/redesign-round-2/README.md`, `tokens.md`, `prototype/r2-dash.jsx`, `prototype/r2.css:203-262`; brief `context/foundation/design-brief-redesign.md` (screen 2)
- Prior slice harness and evidence: `context/archive/2026-10-31-app-shell-navigation/baseline/`, `decisions.md`
- Cycle rule: `src/lib/services/cycle.ts:23-50`; constants `src/lib/services/{cycle,mealplan,protein}.ts`
- Lessons: `context/foundation/lessons.md` (todayInWarsaw, pinned disclaimers, cn(), wording-frozen follow-ups, NEEDS HUMAN CHECK)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Before capture

#### Automated

- [x] 1.1 `git status --short src/` is empty when the before capture runs — d28d3bf
- [x] 1.2 Before capture exits 0, writes all 14 states, every synthetic account deleted
- [x] 1.3 Each cycle and withheld state shows its marker text in `before/` — d28d3bf

### Phase 2: Dashboard in the new order

#### Automated

- [x] 2.1 `npm test` passes incl. `dashboard-hierarchy.repo.test.ts`, colour scan, copy scan and notice pins — 37e4eed
- [x] 2.2 Repo test turns red for a notice moved into `<details>` and for history moved above the plan (reverted, recorded) — 37e4eed
- [x] 2.3 `npm run lint` passes — 37e4eed
- [x] 2.4 `npx astro check` reports 0 errors — 37e4eed
- [x] 2.5 `npm run build` passes and built CSS contains the 860 px `@container` rule — 37e4eed

### Phase 3: After capture and proof

#### Automated

- [x] 3.1 After capture exits 0 on the same Warsaw date, every account deleted — abe0d14
- [x] 3.2 `compare.mjs before after` exits 0: sorted `<main>` lines identical in all 14 states — abe0d14
- [x] 3.3 Figure lines (cycle day, next dose, overdue, missed, protein grams, basis, meals) identical, listed in decisions.md — abe0d14
- [x] 3.4 After HTML: section order increasing and no notice inside `<details>` in any state — abe0d14
- [x] 3.5 `<body>` text outside `<main>` identical before/after in every state — abe0d14
- [x] 3.6 `npm run smoke` passes against port 4331 — abe0d14
- [x] 3.7 `npm test`, `npm run lint`, `npx astro check`, `npm run build` green on the final tree — abe0d14

#### Manual

- [ ] 3.8 360 px light/dark: order dose log → cycle → plan → toggle → history; nothing hidden behind the bottom bar
- [ ] 3.9 ≥860 px content: dose log and cycle side by side; protein left, phase and meals right; single column below
- [ ] 3.10 Due-today, overdue, missed and long-gap states: every notice visible without opening anything, edit details below the notices
- [ ] 3.11 Nausea toggle: plan busy while saving, calm plan and ticked box after reload, toggle directly under the plan
