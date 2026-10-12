# Dose Edit Implementation Plan

## Overview

Roadmap slice S-28 (M-7, PRD MS-01, FR-003, FR-004). The user can correct the drug or the date of the dose the dashboard shows (the latest one), and the cycle day, next-dose-due and today's meal plan follow the corrected dose. The stored dose can be updated by its owner and by no one else. An edit to a future date, or onto an existing drug and date, is refused by the same rules as a new dose (S-27 trigger and zod schema).

## Current State Analysis

- `public.doses` (`supabase/migrations/20260928202417_create_doses_and_meals.sql:11-21`) has select, insert and delete policies, no update policy — an `authenticated` update today matches 0 rows.
- The S-27 duplicate trigger (`supabase/migrations/20261011120000_doses_refuse_duplicate.sql`, replaced by `20261012120000_doses_refuse_duplicate_skip_unchanged_key.sql`) already fires on `update of user_id, drug, dose_date`, raises SQLSTATE `23505`, skips an update that keeps the key, and is SECURITY INVOKER (lookup sees only the caller's rows). `doseSaveErrorCode` (`src/lib/errors.ts`) maps `23505` → `dose_duplicate`.
- `POST /api/doses` (`src/pages/api/doses.ts:10-16`) holds the zod schema: `drug` in `DRUGS`, `dose_date` `YYYY-MM-DD` and `<= todayInWarsaw(new Date())` (`date_in_future`). `POST /api/doses/delete` (`src/pages/api/doses/delete.ts`) is the pattern for an id-based route (`z.uuid("dose_invalid")`, `.eq("id").eq("user_id")`).
- The dashboard (`src/pages/dashboard.astro:46-52`) picks the latest dose with `order dose_date desc, created_at desc, limit 1`; `doseCycleStatus(dose, todayIso)` (`src/lib/services/cycle.ts:23`) derives everything else from that one row. Success shows a fixed "Zapisano." for `?success=1` (`:67`, `:132`).
- `DoseLogForm.astro` is the shared dose form (fixed `action="/api/doses"`, `id="dose_date"`, `value={todayIso}`); it renders for the first dose (`:151`) and, when a dose exists, for the next dose (`:347`).
- Copy: `ERROR_MESSAGES` in `src/lib/errors.ts` is the one catalogue, pinned by `src/lib/errors.test.ts`. The repo-wide English scan (`src/lib/copy-scan.repo.test.ts` `inScope`) covers pages, components and some `src/lib/services/*` modules but not `src/lib/errors.ts`; today `findEnglishCopy` reports nothing on `errors.ts` (checked during planning).
- `supabase/tests/database/rls_isolation.test.sql` already asserts "B update of A dose affects 0 rows" and has an open-update canary; with no update policy that assertion is trivially true. `dose_duplicate_guard.test.sql` exercises the update path only as superuser.

## Desired End State

- An `authenticated` user can update `drug`/`dose_date` of their own dose; another account's update changes 0 rows; an owner cannot move a dose to another `user_id` (42501 from WITH CHECK).
- `POST /api/doses/update` refuses: an invalid id, a dose that is not the caller's current latest (`dose_invalid`); a missing drug / bad / future date (same codes as a new dose); a duplicate (`dose_duplicate`). On success it redirects to `/dashboard?success=dose_updated`, which renders the new Polish success message.
- The dashboard's dose card offers "Popraw tę dawkę" (a `<details>` disclosure) with the shared dose form prefilled with the latest dose's drug and date.
- After an edit that makes another dose the latest, the dashboard shows that dose's drug and the cycle day computed from it.

### Key Discoveries:

- "Latest" is defined by the dashboard query (`dose_date desc, created_at desc`). Editing a date does not change `created_at`, so if the edited dose lands on the same date as another dose (different drug), the tiebreak still prefers the one created later. This is the dashboard's existing rule and is kept as-is.
- With only a `USING` clause Postgres reuses it as `WITH CHECK`; the lead asked for an explicit `WITH CHECK`, and the canary must show that a permissive `WITH CHECK (true)` lets an owner hand a dose to another account.
- The S-27 trigger needs no change: it already covers updates and the unchanged-key case (an edit that keeps drug and date succeeds).
- supabase-js `update()` without `.select()` reports no error when 0 rows match; the route must read back the updated id to tell "not found" from success.

## What We're NOT Doing

- Not editing older (non-latest) doses or building a dose history (roadmap Open Question 11; FOLLOW-UP).
- Not changing the S-27 trigger, the drug list, or the dashboard's latest-dose ordering.
- Not moving the delete button (FOLLOW-UP in `decisions.md`).
- Not adding React islands or client-side validation beyond the existing `max={todayIso}` on the date input.
- Not writing clinical wording; the new strings are UI copy (button, submit label, success message).
- Not applying the migration to production (human step).

## Implementation Approach

Database first: one migration adds the owner-only update policy; the isolation test proves the new policy keeps cross-account updates at 0 rows and blocks re-assignment, with canaries; the S-27 test gains authenticated-role update cases and the "latest changes after edit" ordering check. Then the app: a shared dose-fields schema and latest-dose query move to `src/lib/services/doses.ts`, a new update route reuses them and `doseSaveErrorCode`, the catalogue gains success/edit copy (and joins the English scan), and the dashboard renders the edit form via the shared `DoseLogForm`.

## Phase 1: Database rule and proof

### Overview

Add the owner-only UPDATE policy and prove isolation, the duplicate rule on the authenticated update path, and that an edit can change which dose is latest.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_doses_update_own.sql` (new; timestamp later than `20261012120000`)

**Intent**: Let an authenticated owner update their own dose rows and nothing else.

**Contract**: `create policy "doses_update_own" on public.doses for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);` — same predicate style as the existing dose policies. Header comment names roadmap S-28 and that the S-27 trigger already covers updates.

#### 2. Isolation test

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Keep "another account's update changes 0 rows" meaningful now that an update policy exists, and prove WITH CHECK.

**Contract**: bump `plan(N)`; add, as B: update of A's dose setting `user_id` to B affects 0 rows; as A: update of own dose (`dose_date`) affects 1 row (positive control — shows the 0-row results are due to ownership, not a missing policy); as A: `update ... set user_id = B` on own dose `throws_ok '42501'`; superuser check that A's dose still belongs to A. Canary: a policy `for update to authenticated using (auth.uid() = user_id) with check (true)` makes A's re-assignment to B affect 1 row. Keep the existing open-update canary, but create the new `with check (true)` canary in its own step before `rls_isolation_canary_doses_update` exists (the existing canary already has `with check (true)` and would make the re-assignment assertion pass vacuously); drop the new canary and restore A's dose ownership via superuser before the next block. Run the 42501 assertion and the owner positive control before any canary is created. Order assertions so the positive control's date change does not break the existing "A dose date unchanged after B attacks" check (run it after that check, or assert against the new date).

#### 3. Duplicate guard test

**File**: `supabase/tests/database/dose_duplicate_guard.test.sql`

**Intent**: Prove the S-27 rule on the real (authenticated) update path and the latest-dose change.

**Contract**: bump `plan(N)`; as A (`authenticated`): updating a dose's `dose_date` onto another own dose's drug+date `throws_ok '23505'`; updating `drug` onto an existing key `throws_ok '23505'`; an update that keeps drug and date lives; changing drug to one with no row on that date lives. Latest-dose ordering: with A having ozempic 2026-03-01 and mounjaro 2026-03-08 (latest), moving the mounjaro dose to 2026-02-20 makes `select id from public.doses order by dose_date desc, created_at desc limit 1` return the ozempic dose.

### Success Criteria:

#### Automated Verification:

- Migration applies on the local stack: `npx supabase migration up` exits 0 and `pg_policies` lists `doses_update_own` with both `qual` and `with_check` set
- Database tests pass: `npm run test:db`
- Lint passes: `npm run lint`

#### Manual Verification:

- Canary sanity: temporarily removing `with check` from the new isolation canary (or dropping it) turns its assertion red locally; restore and re-run green (record evidence in `decisions.md`)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Edit route, form and copy

### Overview

Let the user edit the latest dose from the dashboard with the same validation as a new dose, and show the new Polish wording from the catalogue.

### Changes Required:

#### 1. Shared dose helpers

**File**: `src/lib/services/doses.ts` (new)

**Intent**: One source for the dose-field rules and the "latest dose" query so the create route, the update route and the dashboard cannot drift.

**Contract**: `export const DoseFieldsSchema` (zod object: `drug` `z.enum(DRUGS, { error: "drug_required" })`, `dose_date` regex `date_invalid` + refine `value <= todayInWarsaw(new Date())` `date_in_future`) — moved from `src/pages/api/doses.ts`; `export function latestDoseQuery(supabase)` returning the `from("doses").select("id, dose_date, drug").order("dose_date", desc).order("created_at", desc).limit(1).maybeSingle()` builder. `src/pages/api/doses.ts`, `src/pages/dashboard.astro` and the fallback latest-dose read in `src/pages/taper.astro:26-32` (same ordering, currently a third copy selecting only `drug`) switch to these without behaviour change.

#### 2. Update route

**File**: `src/pages/api/doses/update.ts` (new)

**Intent**: Update drug/date of the caller's latest dose.

**Contract**: `prerender = false`; `POST` form fields `dose_id`, `drug`, `dose_date`; schema `DoseFieldsSchema.extend({ dose_id: z.uuid("dose_invalid") })`; validation failure → `/dashboard?error=<validationErrorCode>`; no client → `service_unavailable`; no user → `not_signed_in`; `latestDoseQuery` result id ≠ `dose_id` (or no dose) → `dose_invalid`; `update({ drug, dose_date }).eq("id", dose_id).eq("user_id", user.id).select("id")`: error → log code+message, redirect `doseSaveErrorCode(error)`; 0 rows → `dose_invalid`; success → `/dashboard?success=dose_updated`. No raw error text in the URL (enforced by `src/lib/errors.test.ts` "API routes and pages").

#### 3. Copy catalogue

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`, `src/lib/copy-scan.repo.test.ts`

**Intent**: New Polish strings live in the existing catalogue and are pinned and scanned.

**Contract**: `export const SUCCESS_MESSAGES = { "1": "Zapisano.", dose_updated: "Zapisano zmiany w dawce." }` and `successMessage(code)` returning the message or `null` for missing/unknown codes (never the input); `export const DOSE_EDIT_COPY = { toggle: "Popraw tę dawkę", submit: "Zapisz zmiany" }`. Tests pin both constants verbatim and cover `successMessage` (known, unknown, null, empty). `inScope` in `copy-scan.repo.test.ts` additionally matches `src/lib/errors.ts`.

#### 4. Dose form reuse

**File**: `src/components/DoseLogForm.astro`

**Intent**: Serve both "log a dose" and "edit this dose".

**Contract**: new optional props `action` (default `/api/doses`), `doseId` (renders `<input type="hidden" name="dose_id">` when set), `defaultDate` (default `todayIso`), `idPrefix` (prefixes the date input `id`/`for`, default none, so two forms on one page have unique ids). Existing call sites render identical HTML.

#### 5. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Offer the edit inside the dose card and show the right success message.

**Contract**: use `latestDoseQuery` (also in `taper.astro`, see helper above); `success` text via `successMessage(Astro.url.searchParams.get("success"))` (the existing "Zapisano." for `1` unchanged); in the dose card add a `<details>` whose `<summary>` (touch-size, styled from tokens, `cn()` for merging) shows `DOSE_EDIT_COPY.toggle` and whose body renders `DoseLogForm` with `action="/api/doses/update"`, `doseId={dose.id}`, `defaultDrug={dose.drug}`, `defaultDate={dose.dose_date}`, `idPrefix="edit-"`, `submitLabel={DOSE_EDIT_COPY.submit}`. Colours only from tokens (colour scan must stay green).

#### 6. Cycle proof (unit)

**File**: `src/lib/services/cycle.test.ts`

**Intent**: Pin the arithmetic half of "an edit that changes the latest dose still yields a correct cycle day".

**Contract**: a case: doses ozempic `2026-03-01` and mounjaro `2026-03-08`, today `2026-03-10`; after moving mounjaro to `2026-02-20`, the latest is ozempic `2026-03-01` and `doseCycleStatus` gives `cycleDay` 10 / the ozempic rule's state (assert the values the function's documented rules produce; do not add new rules).

### Success Criteria:

#### Automated Verification:

- Unit tests pass (incl. pinned copy, `successMessage`, English scan with `errors.ts`, colour scan): `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Database tests still pass: `npm run test:db`

#### Manual Verification:

- With `npm run preview` on the local stack and a throwaway confirmed account (deleted afterwards via `/api/account/delete`): POST `/api/doses/update` changing drug and date of the latest dose → `?success=dose_updated`, dashboard HTML shows "Zapisano zmiany w dawce." and the new drug label
- Same setup: an update with a future date (tomorrow per `todayInWarsaw`) → `error=date_in_future`; onto an existing drug+date of another own dose → `error=dose_duplicate`; with an older (non-latest) dose's id → `error=dose_invalid`; data unchanged after each
- Same setup: with two doses, moving the latest one's date before the other makes the dashboard show the other dose's drug and "Dzień N" matching `doseCycleStatus` for it
- Same setup: a second account's POST with the first account's latest dose id → `error=dose_invalid` and the first account's dose is unchanged (DB query)
- Browser: on the dashboard, "Popraw tę dawkę" opens the prefilled form, saving shows the success alert, keyboard focus and layout are fine at phone width
- A native Polish speaker confirms "Popraw tę dawkę", "Zapisz zmiany" and "Zapisano zmiany w dawce."

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding. Rows 2.10 and 2.11 need a browser user and a native Polish speaker; in an unattended run leave them unticked and list them under `NEEDS HUMAN CHECK` in `decisions.md` with the exact steps/text.

---

## Testing Strategy

### Unit Tests:

- `SUCCESS_MESSAGES`, `DOSE_EDIT_COPY` pinned; `successMessage` known/unknown/null/empty.
- `doseCycleStatus` after a latest-changing edit.
- Repo-wide English scan now includes `src/lib/errors.ts`; colour scan covers the dashboard change.
- Existing "API routes and pages" redirect scan picks up the new route automatically.

### Integration Tests:

- `rls_isolation.test.sql`: cross-account update 0 rows, owner positive control, WITH CHECK 42501, WITH CHECK canary.
- `dose_duplicate_guard.test.sql`: authenticated update duplicates → 23505; unchanged key lives; latest ordering after edit.
- `account_deletion_cascade.test.sql` unchanged and passing.

### Manual Testing Steps:

1. Sign in, log Ozempic for a week ago and Mounjaro for today.
2. "Popraw tę dawkę" → change date of Mounjaro to two weeks ago → dashboard shows Ozempic and its cycle day.
3. Try editing to tomorrow → "Data dawki nie może być w przyszłości."

## Performance Considerations

One extra indexed latest-dose read per edit; negligible.

## Migration Notes

- Forward-only: adds one policy, touches no rows.
- Rollback: `drop policy "doses_update_own" on public.doses;` — the route then gets 0 rows and redirects `dose_invalid`.
- Deploy order: migration before or with the app; without it every edit fails safely with `dose_invalid`.

## References

- Roadmap: `context/foundation/roadmap.md` (S-28, M-7)
- S-27 decisions: `context/archive/2026-10-11-dose-duplicate-guard/decisions.md`
- Decisions: `context/changes/dose-edit/decisions.md`
- Patterns: `src/pages/api/doses/delete.ts`, `supabase/tests/database/rls_isolation.test.sql`
- Lessons: `context/foundation/lessons.md` (todayInWarsaw, NEEDS HUMAN CHECK, cn())

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database rule and proof

#### Automated

- [x] 1.1 Migration applies on the local stack: `npx supabase migration up` exits 0 and `pg_policies` lists `doses_update_own` with both `qual` and `with_check` set — 15bf2e7
- [x] 1.2 Database tests pass: `npm run test:db` — 15bf2e7
- [x] 1.3 Lint passes: `npm run lint` — 15bf2e7

#### Manual

- [x] 1.4 Canary sanity: weakening the new isolation canary turns its assertion red locally; restored and green again — 15bf2e7

### Phase 2: Edit route, form and copy

#### Automated

- [x] 2.1 Unit tests pass (incl. pinned copy, `successMessage`, English scan with `errors.ts`, colour scan): `npm test` — f98ead7
- [x] 2.2 Lint passes: `npm run lint` — f98ead7
- [x] 2.3 Type check passes: `npx astro check` — f98ead7
- [x] 2.4 Build passes: `npm run build` — f98ead7
- [x] 2.5 Database tests still pass: `npm run test:db` — f98ead7

#### Manual

- [x] 2.6 Preview: editing drug and date of the latest dose redirects `success=dose_updated` and the dashboard shows the message and new drug — f98ead7
- [x] 2.7 Preview: future date → `date_in_future`, duplicate → `dose_duplicate`, non-latest id → `dose_invalid`; data unchanged — f98ead7
- [x] 2.8 Preview: an edit that makes another dose the latest shows that dose and its correct cycle day — f98ead7
- [x] 2.9 Preview: another account's edit of the first account's dose → `dose_invalid`, dose unchanged — f98ead7
- [ ] 2.10 Browser: the edit disclosure opens a prefilled form, saving shows the success alert, focus and phone layout are fine
- [ ] 2.11 Native Polish speaker confirms the three new strings
