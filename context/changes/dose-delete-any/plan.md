# Delete Any Saved Dose Implementation Plan

## Overview

Roadmap slice S-31 (MS-03, FR-003, FR-004): the user can delete any dose listed in the dashboard's dose history, not only the latest one. After a delete, the cycle day, next-dose-due and the meal plan follow whichever dose is now the latest, or the dashboard shows the empty "log your first dose" state when no dose is left. Each row gets a two-step delete (toggle, then confirm) so an older dose is not removed by a stray tap.

## Current State Analysis

- `src/pages/api/doses/delete.ts:12-40` already deletes any dose id owned by the signed-in user (`.eq("id", …).eq("user_id", user.id)`), validates `dose_id` with zod, logs raw errors and redirects with `error=dose_delete_failed` or `success=1`. The owner-only delete policy is proven by `supabase/tests/database/rls_isolation.test.sql:61-62`.
- The only delete control is the "Usuń tę dawkę" form inside the meal-plan card (`src/pages/dashboard.astro:358-364`), rendered only when `showPlan` (a dose **and** a weight). Without a weight, no dose can be deleted.
- `src/components/DoseHistory.astro` lists up to 52 doses (`doseHistoryQuery`, `src/lib/services/doses.ts:33-40`), newest first. Since S-30 (archived `context/archive/2026-10-12-dose-edit-any/`) each `<li>` (`DoseHistory.astro:32-61`) holds a drug/date line (`:33-38`) and a `<details>` edit disclosure (`:39-60`): a `<summary>` "Popraw tę dawkę" whose `aria-label` is composed inline as `` `${DOSE_EDIT_COPY.toggle}: ${DRUG_LABELS[dose.drug]}, ${formatDoseDate(dose.dose_date)}` `` (`:41`) with classes merged through `cn()` and the file's `FOCUS` constant (`:19-20`, `:42-45`), and, opened, a prefilled `DoseLogForm` posting to `/api/doses/update` with `doseId={dose.id}` (`:50-58`). So every history row already renders one `name="dose_id"` hidden input (`DoseLogForm.astro:24`). Ids are built in the frontmatter (`rowPrefix`, `:18`) because the English-copy scan flags English words in markup template literals (S-30 decisions).
- `src/pages/api/doses/update.ts:36-53` (S-30) now edits any owned dose and maps 0 updated rows to `error=dose_invalid`; the delete route keeps its own 0-row behaviour (see "What We're NOT Doing").
- Cycle day, next-dose-due and meal phase are all derived from `latestDoseQuery` (`src/lib/services/doses.ts:20-28`) on every request (`dashboard.astro:43-74`); with no dose, `DoseLogForm` with "Zapisz dawkę" renders (`dashboard.astro:151`) and the plan card is hidden (`showPlan`, `:71`). So "follow the new latest dose" is already true by construction after a redirect; this slice must prove it, not build it.
- Overdue / missed states are already rendered by the cycle card (`dashboard.astro:181-213`) for whatever dose is latest.
- A delete currently reports "Zapisano." (`SUCCESS_MESSAGES["1"]`, `src/lib/errors.ts:32-35`), which reads wrong for a delete.
- Copy pattern: `DOSE_EDIT_COPY` / `DOSE_HISTORY_COPY` constants in `src/lib/errors.ts:37-46`, pinned in `src/lib/errors.test.ts:205-218`. The English-copy scan and colour scan already cover every `src/components/*.astro`.
- The "Popraw tę dawkę" toggles — the cycle card's (`dashboard.astro:215-235`) and each history row's (`DoseHistory.astro:39-60`) — are native `<details>`/`<summary>`: the no-JS disclosure pattern to reuse. The cycle card's edit form also renders `name="dose_id"` with the latest id, earlier in the page than the history.
- `scripts/smoke.mjs` signs up, checks the empty history line, signs out/in and deletes the account; it never logs a dose.

## Desired End State

Every history row has a "Usuń" toggle; opening it shows a destructive button whose accessible text names the drug and date ("Usuń dawkę: Ozempic, 5 października 2026"). Submitting it POSTs that row's id to `/api/doses/delete`, which redirects to `/dashboard?success=dose_deleted` ("Usunięto dawkę."). The meal-plan card no longer carries its own delete button. After deleting the latest dose the cycle card, next-dose-due and meal phase come from the next-newest dose (including an overdue state, shown as today); after deleting the last dose the dashboard shows the first-dose form and the empty history line. Verified by `npm test`, `npm run lint`, `npx astro check`, `npm run build`, an extended `npm run smoke`, and a preview + curl run.

### Key Discoveries:

- `src/pages/api/doses/delete.ts:39` — the only route change is the success code; ownership, validation and error mapping stay as they are.
- `src/lib/services/doses.ts:18-19` — latest/history share one ordering, so the row the user deletes as "newest" is exactly the dose the cycle card showed.
- `src/pages/dashboard.astro:404` — the busy script disables submit buttons of every `main form` on submit; history forms sit inside `main`, so they get the double-submit guard for free.
- `src/components/DoseHistory.astro:41` — S-30 already names each row toggle "<toggle>: <drug>, <date>" for screen readers; the delete toggle follows the same pattern so 52 "Usuń" summaries stay distinguishable.
- lessons.md "Merge shared variant classes with overrides through cn()" — the delete button's `className` overrides must go through `cn()` / the `className` prop, not `class:list`.
- lessons.md "Use todayInWarsaw for every calendar today" — the server counts cycle days from the Warsaw date, so the smoke test must derive its dose dates and the expected day number from the Warsaw calendar date (`Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" })`, no dependency), not from the UTC date.

## What We're NOT Doing

- No change to the edit behaviour S-30 shipped: the row edit `<details>`, its `DoseLogForm`, its summary text and `aria-label`, and the cycle card's edit toggle stay as they are. The only touch to the row edit markup is wrapping it, together with the new delete disclosure, in a shared toggle row and adding the `open:basis-full` layout class (Phase 2 §1).
- No database, policy or trigger change; no new pgTAP test (`doses_delete_own` is already proven by `rls_isolation.test.sql`).
- No undo / soft delete.
- No change to how a delete of an already-gone id is reported (it still redirects with success; the user's goal — the dose is gone — holds). Recorded in `decisions.md`.
- No new overdue wording; the existing cycle card states are reused.
- No change to the create route's or profile route's generic `success=1`.

## Implementation Approach

Keep the server path as-is and move the control: a per-row two-step `<details>` delete inside `DoseHistory.astro`, placed next to the row's S-30 edit toggle, a dedicated success message, removal of the weight-gated button, and an end-to-end smoke extension that proves the dashboard re-derives from the remaining latest dose and lands on the empty state.

## Phase 1: Copy, success code and row label

### Overview

Add the Polish wording and the pure helper the row needs, and make the delete route report a delete.

### Changes Required:

#### 1. Delete copy and success message

**File**: `src/lib/errors.ts`

**Intent**: Add the delete wording next to the other dose copy and a success message that says the dose was deleted.

**Contract**: `SUCCESS_MESSAGES` gains `dose_deleted: "Usunięto dawkę."`. New `DOSE_DELETE_COPY = { toggle: "Usuń", confirm: "Usuń dawkę" } as const` (`toggle` is the row's `<summary>`; `confirm` is the visible button text, completed by the row label for the accessible name).

#### 2. Row label helper

**File**: `src/lib/services/doses.ts`

**Intent**: One pure function that produces the drug-and-date label for a row, so the confirm button's accessible name is testable and identical to what the row shows.

**Contract**: add `import { DRUG_LABELS } from "@/lib/drugs"` (not imported in `doses.ts` today; `DRUGS` is). `doseRowLabel(dose: Pick<Dose, "drug" | "dose_date">): string` → `` `${DRUG_LABELS[dose.drug]}, ${formatDoseDate(dose.dose_date)}` `` (e.g. `"Ozempic, 5 października 2026"`).

#### 3. Delete route success code

**File**: `src/pages/api/doses/delete.ts`

**Intent**: Report a delete as a delete.

**Contract**: final redirect becomes `/dashboard?success=dose_deleted`; every other branch unchanged.

#### 4. Tests

**Files**: `src/lib/errors.test.ts`, `src/lib/services/doses.test.ts`

**Intent**: Pin the new copy and success message; pin the label format, including a date that a local-time formatter would shift.

**Contract**: the `SUCCESS_MESSAGES` `toEqual` gains `dose_deleted`; a `DOSE_DELETE_COPY` `toEqual`; `doseRowLabel({ drug: "ozempic", dose_date: "2026-10-05" })` equals `"Ozempic, 5 października 2026"` and a `…-01-01` date keeps day 1. The "API routes and pages" block (`errors.test.ts:138-173`) only scans redirects for raw error text, so it needs no change.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Deliberate break: changing `dose_deleted` text or the label separator turns `npm test` red (then restore)

#### Manual Verification:

- A native Polish speaker confirms "Usuń", "Usuń dawkę: Ozempic, 5 października 2026" and "Usunięto dawkę." read naturally

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Per-row delete, dashboard cleanup and smoke

### Overview

Put the two-step delete on every history row, remove the weight-gated button, and prove the post-delete dashboard end to end.

### Changes Required:

#### 1. Per-row delete in the history

**File**: `src/components/DoseHistory.astro`

**Intent**: Every row offers delete regardless of weight, behind a disclosure so an older dose is not removed by one tap, sitting alongside the row's existing edit toggle without changing how edit works.

**Contract**: each `<li>` keeps the drug/`<time>` line (`:33-38`) unchanged. Below it, a new toggle row `<div class="flex flex-wrap items-start gap-x-4">` contains, in this order, (a) the existing edit `<details>` (`:39-60`) moved in unchanged except for `class="open:basis-full"`, and (b) a new delete `<details class="open:basis-full">`. Closed, both summaries sit on one line ("Popraw tę dawkę" then "Usuń"); an opened disclosure takes the full row width so the edit form keeps its current width and the delete confirm drops below. DOM/tab order: edit summary, (edit form if open), delete summary. The summary class string the edit summary uses today (`:42-45`) is hoisted to one frontmatter constant built with `cn(…, FOCUS)` and used by both summaries (rendered edit classes identical). The delete `<summary>` text is `DOSE_DELETE_COPY.toggle` with ``aria-label={`${DOSE_DELETE_COPY.toggle}: ${doseRowLabel(dose)}`}`` (frontmatter or attribute expression, no English words in markup literals; min 44 px via `min-h-11`, focus-visible outline via `FOCUS`). Opened, it shows `<div class="pt-3">` with `<form method="POST" action="/api/doses/delete">` holding `<input type="hidden" name="dose_id" value={dose.id}>` and a `Button type="submit" variant="destructive" size="touch"` with `className="w-full dark:bg-destructive"` (the override the removed meal-plan button carried, merged via the `className` prop) whose text is `` `${DOSE_DELETE_COPY.confirm}: ${doseRowLabel(dose)}` ``. Add imports `Button` (`@/components/ui/button`), `DOSE_DELETE_COPY` and `doseRowLabel`. The edit summary's inline `aria-label` stays as written (not refactored onto `doseRowLabel`). Colours only from tokens; class overrides via `cn()`. Rows stay readable at ~375 px (the toggle row wraps).

#### 2. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: One delete path: remove the meal-plan card's "Usuń tę dawkę" form; nothing else in the derivation changes.

**Contract**: the `<form method="POST" action="/api/doses/delete">` block at `:358-364` is deleted; the `Button` import (`:19`) stays (still used by the sign-out form at `:380-384`). `latestDoseQuery`, `doseCycleStatus`, the first-dose form, the cycle card's edit toggle (`:215-235`) and the history wiring (`:370`, incl. the `todayIso` prop S-30 added) are unchanged.

#### 3. Smoke test

**File**: `scripts/smoke.mjs`

**Intent**: Prove end to end that deleting the latest dose makes the dashboard follow the older one, and deleting the last one lands on the empty state without an error.

**Contract**: after "dashboard renders for signed-in user", add steps: POST `/api/doses` with `{ drug: "mounjaro", dose_date: <Warsaw today − 20 days> }` and `{ drug: "ozempic", dose_date: <Warsaw today − 3 days> }` (each → 302 `/dashboard?success=1`); GET `/dashboard` and capture the history rows' delete ids in order (newest first). Since S-30 every history row also renders an edit form with `name="dose_id"` (and the cycle card one more, earlier in the page), so a plain `name="dose_id"` regex would capture each id twice; match only delete forms instead: `/action="\/api\/doses\/delete"[\s\S]*?name="dose_id" value="([0-9a-f-]{36})"/g` (the meal-plan delete form is gone and smoke sets no weight, so every match is a history row). On the same page assert the edit forms survived: exactly 3 occurrences of `action="/api/doses/update"` (two rows + cycle card); POST `/api/doses/delete` with the newest id → 302 `/dashboard?success=dose_deleted`; GET `/dashboard` → body includes "Usunięto dawkę.", includes "Usuń dawkę: Mounjaro", excludes "Usuń dawkę: Ozempic", and the cycle card shows the Mounjaro-derived day (`Dzień 21 od ostatniej dawki` — 20 days exceeds Mounjaro's 4-day window, so the `missed` branch renders, `dashboard.astro:183-184`, `:206-212`; `cycleDay = daysSince + 1`, `src/lib/services/cycle.ts:32`). Before the first delete the same page must show the Ozempic-derived `Dzień 4 / 7`; POST delete with the remaining id → 302; GET `/dashboard` → includes "Nie masz jeszcze zapisanych dawek." and "Zapisz dawkę", excludes "Usuń dawkę:". The step list stays a sequential array; captured ids live in module-level variables read by later steps. Existing signout/delete-account steps run after these.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (incl. colour and English-copy repo scans): `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Smoke passes against a local preview with local Supabase: `npm run smoke`
- Database tests still pass: `npm run test:db`

#### Manual Verification:

- Preview + curl, account without a weight: three doses on distinct dates; every history row has a delete form with its own id next to its S-30 edit form (`/api/doses/update` forms = rows + 1); deleting the middle (older, non-latest) dose leaves the cycle card's day and drug unchanged and removes only that row; a row edit (POST `/api/doses/update`) still returns `success=dose_updated`
- Preview + curl: deleting the latest dose moves the cycle card to the next-newest dose, including an overdue/missed state when that dose is old enough (shown, not hidden)
- Preview + curl: deleting the last dose shows the first-dose form and the empty history line, no error alert
- Preview + curl: a second account POSTing the first account's dose id leaves that dose in place (RLS)
- Browser: at ~375 px and desktop, light and dark, each row shows "Popraw tę dawkę" and "Usuń" side by side when closed; "Usuń" opens the confirm button, "Popraw tę dawkę" still opens its prefilled full-width form, keyboard focus is visible on both, no horizontal scroll, the meal-plan card has no delete button

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding.

---

## Testing Strategy

### Unit Tests:

- `DOSE_DELETE_COPY` and `SUCCESS_MESSAGES.dose_deleted` pinned in `errors.test.ts`.
- `doseRowLabel` format and UTC date handling in `doses.test.ts`.

### Integration Tests:

- `npm run smoke`: log two doses → edit forms still rendered per row → delete latest → dashboard derives from the older one → delete last → empty state.
- `npm run test:db`: unchanged; existing `rls_isolation.test.sql` covers cross-account delete.

### Manual Testing Steps:

1. Preview with local Supabase; account without weight; log 3 doses; each row has edit + delete forms; delete the middle one; cycle card unchanged; a row edit still saves.
2. Delete the latest; cycle card follows the remaining one (overdue if applicable).
3. Delete the last; first-dose form and empty line, no error.
4. Browser check of both disclosures side by side at phone and desktop widths, both themes.

## Performance Considerations

None: one form per row (≤ 52), no extra queries.

## Migration Notes

None: no schema change.

## References

- Roadmap: `context/foundation/roadmap.md` (S-31)
- Prior slice: `context/archive/2026-10-12-dose-history-view/plan.md`
- Edit toggle pattern: `src/pages/dashboard.astro:215-235`, per-row `src/components/DoseHistory.astro:39-60`
- S-30 (per-row edit, same files): `context/archive/2026-10-12-dose-edit-any/plan.md`
- Delete route: `src/pages/api/doses/delete.ts`
- Decisions: `context/changes/dose-delete-any/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Copy, success code and row label

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 5986b75
- [x] 1.2 Lint passes: `npm run lint` — 5986b75
- [x] 1.3 Deliberate break: changing `dose_deleted` text or the label separator turns `npm test` red (then restore) — 5986b75

#### Manual

- [ ] 1.4 A native Polish speaker confirms "Usuń", "Usuń dawkę: Ozempic, 5 października 2026" and "Usunięto dawkę." read naturally

### Phase 2: Per-row delete, dashboard cleanup and smoke

#### Automated

- [x] 2.1 Unit tests pass (incl. colour and English-copy repo scans): `npm test` — a6d906d
- [x] 2.2 Lint passes: `npm run lint` — a6d906d
- [x] 2.3 Type check passes: `npx astro check` — a6d906d
- [x] 2.4 Build passes: `npm run build` — a6d906d
- [ ] 2.5 Smoke passes against a local preview with local Supabase: `npm run smoke`
- [x] 2.6 Database tests still pass: `npm run test:db` — a6d906d

#### Manual

- [ ] 2.7 Preview + curl, account without a weight: three doses on distinct dates; every history row has a delete form with its own id next to its S-30 edit form (`/api/doses/update` forms = rows + 1); deleting the middle (older, non-latest) dose leaves the cycle card's day and drug unchanged and removes only that row; a row edit (POST `/api/doses/update`) still returns `success=dose_updated`
- [ ] 2.8 Preview + curl: deleting the latest dose moves the cycle card to the next-newest dose, including an overdue/missed state when that dose is old enough (shown, not hidden)
- [ ] 2.9 Preview + curl: deleting the last dose shows the first-dose form and the empty history line, no error alert
- [ ] 2.10 Preview + curl: a second account POSTing the first account's dose id leaves that dose in place (RLS)
- [ ] 2.11 Browser: at ~375 px and desktop, light and dark, each row shows "Popraw tę dawkę" and "Usuń" side by side when closed; "Usuń" opens the confirm button, "Popraw tę dawkę" still opens its prefilled full-width form, keyboard focus is visible on both, no horizontal scroll, the meal-plan card has no delete button
