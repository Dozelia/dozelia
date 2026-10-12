# Dose Edit Any Implementation Plan

## Overview

Roadmap slice S-30 (M-8, PRD MS-02, FR-003, FR-004). The user can correct the drug or the date of any dose in the dashboard's history, not only the latest one. The cycle day, next-dose-due and today's meal plan keep coming from whichever dose is the latest after the correction — which may be a different dose than before (an older dose moved to a newer date, or the latest moved back). The future-date and same-drug-same-date refusals apply to every dose exactly as to the latest.

## Current State Analysis

- `POST /api/doses/update` (`src/pages/api/doses/update.ts:36-46`) loads `latestDoseQuery` and redirects `dose_invalid` when `latest?.id !== doseId`. This is the only thing that limits edits to the latest dose; the update itself already filters `.eq("id", doseId).eq("user_id", user.id).select("id")` and maps 0 rows to `dose_invalid` (`:48-62`).
- Validation (`DoseFieldsSchema`, `src/lib/services/doses.ts:10-16`) refuses a missing drug, a bad date and a future date (`todayInWarsaw`); the S-27 trigger refuses a duplicate drug+date on update with `23505`, mapped by `doseSaveErrorCode` to `dose_duplicate`. Neither depends on which dose is edited.
- RLS: `doses_update_own` (`supabase/migrations/20261012130000_doses_update_own.sql`) gives owner-only update with WITH CHECK; `rls_isolation.test.sql` proves cross-account updates change 0 rows. No database change is needed.
- `supabase/tests/database/dose_duplicate_guard.test.sql:81-111` proves, as an authenticated owner, duplicate refusals on update and one direction of "latest changes after an edit" (latest moved back → other dose becomes latest).
- `src/lib/services/cycle.test.ts:109` ("doseCycleStatus after an edit changes the latest dose") covers the same single direction.
- `DoseHistory.astro` renders a read-only `<ol>` of up to 52 doses (`doseHistoryQuery`, same ordering as `latestDoseQuery`). `DoseLogForm.astro` already accepts `action`, `doseId`, `defaultDrug`, `defaultDate`, `idPrefix`, `submitLabel`.
- `dashboard.astro` shows a `<details>` "Popraw tę dawkę" toggle in the dose card that edits the latest dose (S-28), and passes `doses`/`truncated` to `DoseHistory`.
- Copy: `DOSE_EDIT_COPY` (`toggle`, `submit`) and `SUCCESS_MESSAGES.dose_updated` already exist in `src/lib/errors.ts` and are pinned; every `src/components/*.astro` is in the English-copy and colour scans.

## Desired End State

- `POST /api/doses/update` accepts the id of any dose the signed-in user owns; another user's id, an unknown id or a malformed id → `dose_invalid`, data unchanged.
- Each history row offers "Popraw tę dawkę" that opens the shared dose form prefilled with that row's drug and date and posts to `/api/doses/update`; saving redirects to `/dashboard?success=dose_updated`.
- After any edit the dose card, cycle day, next-dose-due and meal plan reflect the dose that is latest by `dose_date desc, created_at desc`, in both directions (older moved forward becomes latest; latest moved back yields to another).
- An edit of an older dose to a future date → `date_in_future`; onto another own dose's drug+date (including the latest's) → `dose_duplicate`.

### Key Discoveries:

- Lifting the guard is a deletion in one route; ownership stays enforced by the route's `user_id` filter and by RLS, so no new authorization code is needed.
- `latestDoseQuery` is no longer used by `update.ts` after the change; it stays used by the dashboard and taper page.
- Tie on the same date between two doses of different drugs keeps the existing `created_at` tiebreak (S-28 decision); this slice does not change it.
- In pgTAP, rows inserted in one transaction share `now()` for `created_at`, so new ordering assertions must use distinct dates.

## What We're NOT Doing

- No database migration, policy or trigger change.
- No delete per row (S-31) and no change to the "Usuń tę dawkę" button.
- No removal or change of the dose-card "Popraw tę dawkę" toggle.
- No new Polish wording; per-row accessible names are composed only from existing strings (`DOSE_EDIT_COPY.toggle`, `DRUG_LABELS`, `formatDoseDate`).
- No change to the latest-dose ordering, history cap (52) or cycle rules.
- No React island, no client-side validation beyond the existing `max={todayIso}`.
- No production migration apply (human step, FOLLOW-UP).

## Implementation Approach

Phase 1 lifts the latest-only guard and extends the existing proofs to the older-dose direction (pgTAP ordering and duplicate on an older dose, cycle unit case). Phase 2 adds the per-row edit disclosure to the history list using the shared form, then verifies end to end on a local preview with curl.

## Phase 1: Edit route accepts any own dose, with proofs

### Overview

Remove the latest-only refusal and prove that edits of older doses follow the same rules and can change which dose is the latest.

### Changes Required:

#### 1. Update route

**File**: `src/pages/api/doses/update.ts`

**Intent**: Let the owner update any of their doses; the roadmap outcome is that the route no longer refuses a non-latest dose.

**Contract**: remove the `latestDoseQuery` lookup, its error branch and the `latest?.id !== doseId` check (and the now-unused import). Everything else unchanged: schema, `service_unavailable`, `not_signed_in`, `update(...).eq("id").eq("user_id").select("id")`, error → `doseSaveErrorCode`, 0 rows → `dose_invalid`, success → `/dashboard?success=dose_updated`.

#### 2. Duplicate guard / ordering test

**File**: `supabase/tests/database/dose_duplicate_guard.test.sql`

**Intent**: Prove, on the authenticated update path, the older-dose direction of the risk: an older dose moved to a newer date becomes the latest, and an older dose cannot be moved onto the latest dose's drug+date.

**Contract**: bump `plan(N)`; inside the existing "Latest-dose ordering after an edit" block (as A, after mounjaro was moved to `2026-02-20` and ozempic `2026-03-01` is latest): `throws_ok '23505'` for updating the older mounjaro dose to `drug = 'ozempic', dose_date = '2026-03-01'` (onto the latest's key); then update the older mounjaro dose to `2026-03-05` and assert the dashboard ordering (`order by dose_date desc, created_at desc limit 1`) returns the mounjaro id. Use distinct dates only (shared `created_at`). Per the pgTAP lesson: the 23505 assertion guards the existing S-27 trigger — confirm locally that disabling the trigger turns it red, and note it in `decisions.md`.

#### 3. Cycle proof (unit)

**File**: `src/lib/services/cycle.test.ts`

**Intent**: Pin the arithmetic of the other direction: an older dose moved forward becomes the source of the cycle day.

**Contract**: in `describe("doseCycleStatus after an edit changes the latest dose")` add a case mirroring the pgTAP data: doses ozempic `2026-03-01` (latest) and mounjaro `2026-02-20`; after moving mounjaro to `2026-03-05`, the latest is mounjaro and `doseCycleStatus` for it on a fixed today returns `{ state: "on_track", cycleDay: 6, nextDoseDue: "2026-03-12" }` for today `2026-03-10` (`d = 5`, mounjaro `cycleLengthDays` 7 per `DRUG_CYCLE_RULES`; no new rules). Also assert the pre-edit latest (ozempic) and post-edit latest (mounjaro) differ in drug.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Database tests pass: `npm run test:db`
- Lint passes: `npm run lint` (run `npx astro sync` first in a fresh worktree)
- Type check passes: `npx astro check`

#### Manual Verification:

- Guard sanity (verifiable unattended: run the test file with the trigger dropped before the new assertion, then restore): with the S-27 trigger temporarily disabled locally, the new older-dose 23505 assertion turns red; re-enabled, the suite is green (evidence in `decisions.md`)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Per-row edit in the dose history

### Overview

Offer "Popraw tę dawkę" on every history row, opening the shared dose form prefilled with that dose.

### Changes Required:

#### 1. History list

**File**: `src/components/DoseHistory.astro`

**Intent**: Each row keeps showing drug and date, and adds an edit disclosure for that dose.

**Contract**: new required prop `todayIso: string`. Each `<li>` keeps the drug/date line and adds a `<details>` whose `<summary>` shows `DOSE_EDIT_COPY.toggle`, has an accessible name built only from existing strings (`${DOSE_EDIT_COPY.toggle}: ${DRUG_LABELS[dose.drug]}, ${formatDoseDate(dose.dose_date)}`), is touch-size and styled like the dose-card summary (tokens only, `cn()` for merging, focus outline). The body renders `DoseLogForm` with `action="/api/doses/update"`, `doseId={dose.id}`, `defaultDrug={dose.drug}`, `defaultDate={dose.dose_date}`, `idPrefix={`edit-${dose.id}-`}` (unique date-input ids per row and distinct from the dose card's `edit-`), `submitLabel={DOSE_EDIT_COPY.submit}`. Empty state and truncation note unchanged. The `<li>` changes from a single `flex justify-between` row to a column: the existing drug/date line stays one `flex items-baseline justify-between` row, and the `<details>` sits below it (body wrapper `pt-3`, as in the dose card). Row layout must not cause horizontal scroll at phone width.

#### 2. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Pass today's date so the row forms cap the date input like the other dose forms.

**Contract**: `<DoseHistory doses={doseHistory} truncated={historyTruncated} todayIso={todayIso} />`. The existing submit/`aria-busy` script already covers every `main form`, so new forms get it without change. Nothing else changes.

### Success Criteria:

#### Automated Verification:

- Unit tests pass (English-copy, colour and "API routes and pages" scans included): `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Database tests still pass: `npm run test:db`

#### Manual Verification:

- Preview (`npm run preview`, local Supabase, throwaway confirmed account deleted afterwards via `/api/account/delete`): the dashboard HTML has one edit form per history row, each with the row's `dose_id`, drug checked and date prefilled, and unique date-input ids
- Preview: editing an older (non-latest) dose's drug and date → `?success=dose_updated`, DB row updated, dashboard shows "Zapisano zmiany w dawce."
- Preview: moving an older dose to a date after the latest makes the dose card show its drug and the "Dzień N" that `doseCycleStatus` gives for it; moving the latest back makes the other dose drive the card
- Preview: an older dose edited to tomorrow (`todayInWarsaw`) → `date_in_future`; onto the latest's drug+date → `dose_duplicate`; data unchanged after each
- Preview: a second account's POST with the first account's older dose id → `dose_invalid`, row unchanged (DB query)
- Browser: on the dashboard, a history row's "Popraw tę dawkę" opens the prefilled form, saving shows the success alert; keyboard focus, a screen reader distinguishes rows, layout at phone width (~375px) with no horizontal scroll, light and dark

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation. The browser row needs a human; in an unattended run leave it unticked and list it under `NEEDS HUMAN CHECK` in `decisions.md` with the exact steps.

---

## Testing Strategy

### Unit Tests:

- `doseCycleStatus` for an older dose moved forward to become the latest (both directions now covered).
- Existing scans (English copy, colour tokens, route redirects) cover the changed component and route automatically.

### Integration Tests:

- `dose_duplicate_guard.test.sql`: older dose onto the latest's key → 23505; older dose moved forward becomes latest by the dashboard ordering.
- `rls_isolation.test.sql` unchanged: cross-account update still 0 rows.

### Manual Testing Steps:

1. Sign in, log Ozempic three weeks ago, Mounjaro two weeks ago and Ozempic today.
2. In the history, edit the Mounjaro row to yesterday → the dose card still shows Ozempic (today).
3. Edit the latest Ozempic row back four weeks → the card shows Mounjaro and its cycle day.
4. Edit any row to tomorrow → "Data dawki nie może być w przyszłości."; onto another row's drug and date → duplicate message.

## Performance Considerations

Up to 52 extra small forms in the dashboard HTML (history cap). No extra queries; the update route drops one read.

## Migration Notes

No migration. Relies on `20261012130000_doses_update_own.sql`; where it is not applied (production until the human step), every edit redirects `dose_invalid` as today. Rollback: restore the latest-only check in the route.

## References

- Roadmap: `context/foundation/roadmap.md` (S-30, M-8)
- Prior slices: `context/archive/2026-10-12-dose-edit/plan.md`, `context/archive/2026-10-12-dose-history-view/plan.md`
- Decisions: `context/changes/dose-edit-any/decisions.md`
- Patterns: `src/pages/dashboard.astro` (dose-card `<details>` edit), `src/components/DoseLogForm.astro`
- Lessons: `context/foundation/lessons.md` (todayInWarsaw, cn(), pgTAP guard canaries, NEEDS HUMAN CHECK)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Edit route accepts any own dose, with proofs

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 63d6701
- [x] 1.2 Database tests pass: `npm run test:db` — 63d6701
- [x] 1.3 Lint passes: `npm run lint` — 63d6701
- [x] 1.4 Type check passes: `npx astro check` — 63d6701

#### Manual

- [x] 1.5 Guard sanity: disabling the S-27 trigger turns the older-dose 23505 assertion red; re-enabled, green — 63d6701

### Phase 2: Per-row edit in the dose history

#### Automated

- [x] 2.1 Unit tests pass (English-copy, colour and route scans): `npm test` — 58d599d
- [x] 2.2 Lint passes: `npm run lint` — 58d599d
- [x] 2.3 Type check passes: `npx astro check` — 58d599d
- [x] 2.4 Build passes: `npm run build` — 58d599d
- [x] 2.5 Database tests still pass: `npm run test:db` — 58d599d

#### Manual

- [x] 2.6 Preview: one prefilled edit form per history row with unique date-input ids — 58d599d
- [x] 2.7 Preview: editing an older dose → `success=dose_updated`, row updated, success message shown — 58d599d
- [x] 2.8 Preview: older moved forward becomes latest and drives the card; latest moved back yields to the other dose — 58d599d
- [x] 2.9 Preview: older dose to tomorrow → `date_in_future`; onto the latest's key → `dose_duplicate`; data unchanged — 58d599d
- [x] 2.10 Preview: another account's POST with an older dose id → `dose_invalid`, row unchanged — 58d599d
- [ ] 2.11 Browser: row toggle opens prefilled form, success alert, focus, screen-reader names, phone width, light/dark
