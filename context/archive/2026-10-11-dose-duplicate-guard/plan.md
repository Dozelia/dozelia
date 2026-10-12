# Dose Duplicate Guard Implementation Plan

## Overview

Roadmap slice S-27 (M-7, PRD MS-02, FR-003, Guardrail). A user who submits a second dose with the same drug and the same date is refused by the database, and the dose route turns that refusal into a clear Polish message from the one error catalogue. Two different drugs on the same day stay allowed. The migration must neither fail on duplicate rows that may already exist in production nor delete or change them.

## Current State Analysis

- `public.doses` (`supabase/migrations/20260928202417_create_doses_and_meals.sql:1-7`) has `id`, `user_id`, `drug`, `dose_date`, `created_at`; RLS policies for select, insert and delete only (`:11-21`); no uniqueness rule. Drug values are checked by `doses_drug_allowed_values` (`supabase/migrations/20261005120000_widen_doses_drug.sql`).
- `POST /api/doses` (`src/pages/api/doses.ts:19-55`) validates with zod, inserts, and maps every insert error to `save_failed` (`:47-51`). A double-click or retry therefore saves two identical rows today.
- Error text comes from `ERROR_MESSAGES` in `src/lib/errors.ts:1-29`, pinned verbatim in `src/lib/errors.test.ts:6-36`. `authErrorCode` (`src/lib/errors.ts:49-54`) is the existing pattern for mapping an external error code to a catalogue code.
- The dashboard renders `?error=` through `errorMessage` (checked by `src/lib/errors.test.ts:139-145`); `DoseLogForm.astro` posts to `/api/doses` for the first and the following doses.
- Database tests: `supabase/tests/database/rls_isolation.test.sql` (style: one rolled-back transaction, pgTAP, canaries) and the catalog-driven `account_deletion_cascade.test.sql`; both run via `npm run test:db` and in CI's `smoke` job.
- Production may already contain duplicates (roadmap S-27 Unknown, no owner/decision).

## Desired End State

- Inserting (or, for S-28 later, updating to) a dose whose `user_id`, `drug` and `dose_date` match another row of the same user fails in the database with SQLSTATE `23505`, also under concurrent submits.
- Existing duplicate rows stay exactly as they are; the migration applies on a database that already holds them.
- `/api/doses` redirects to `/dashboard?error=dose_duplicate`, which renders "Dawka tego leku z tą datą jest już zapisana."
- A pgTAP test proves the rule, the per-account scope, the different-drug allowance, the untouched legacy duplicates, and fails when the trigger is removed (canary).

### Key Discoveries:

- Postgres has no `NOT VALID` for unique constraints/indexes; `create unique index` on `(user_id, drug, dose_date)` aborts the migration if any duplicate exists. Hence a trigger, not a unique index.
- RLS `WITH CHECK` runs after BEFORE triggers; with a SECURITY INVOKER function the duplicate lookup sees only the caller's rows, so a forged `user_id` gets `42501` from RLS, never a `23505` that would leak another account's dose.
- Column defaults (including `id`) are filled before BEFORE triggers, so `new.id` is available for the self-exclusion `d.id <> new.id`.
- The local Supabase stack (`supabase_*_dozelia` containers) is shared with the main checkout; prefer rolled-back transactions over `db reset --version` for ad-hoc checks.

## What We're NOT Doing

- Not deleting, merging, flagging or otherwise changing existing duplicate rows (FOLLOW-UP in `decisions.md`).
- Not applying the migration to production (human step; FOLLOW-UP).
- Not adding a dose update policy, edit route or edit UI (S-28).
- Not adding client-side duplicate detection or disabling the submit button; the database rule is the guard.
- Not changing the dashboard query or how existing duplicates are displayed.

## Implementation Approach

A BEFORE INSERT OR UPDATE trigger on `public.doses` takes a transaction-scoped advisory lock keyed by `(user_id, drug, dose_date)`, then refuses the write if another row of that user has the same drug and date. The lock serialises two simultaneous submits of the same key so the second one sees the first after it commits. A plain (non-unique) index on `(user_id, drug, dose_date)` keeps the lookup cheap. None of these objects validate existing rows, so the migration applies regardless of legacy duplicates. The route maps `23505` to a new catalogue code through a small pinned helper.

## Critical Implementation Details

- **Lock key**: build the date part with `to_char(new.dose_date, 'YYYY-MM-DD')`, not `::text`, so the key does not depend on a session's `DateStyle`.
- **Timing & lifecycle**: take the advisory lock before the `exists` lookup. In READ COMMITTED each statement in the plpgsql function gets a fresh snapshot, so the waiting transaction sees the committed first row once the lock is released at commit.

## Phase 1: Database rule

### Overview

Add the trigger-based rule and prove it with pgTAP, including that the migration applies over existing duplicates without changing them.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_doses_refuse_duplicate.sql` (new; timestamp at implementation time, later than `20261006120000`)

**Intent**: Create the lookup index, the trigger function and the trigger. Touches no existing row and builds no unique structure.

**Contract**: index `doses_user_drug_date_idx` on `public.doses (user_id, drug, dose_date)` (non-unique); function `public.doses_refuse_duplicate()` returns trigger, `language plpgsql`, SECURITY INVOKER, `set search_path = ''`; trigger `doses_refuse_duplicate` `before insert or update of user_id, drug, dose_date on public.doses for each row`. Raises `errcode = 'unique_violation'` (23505) with message `doses_same_drug_date`. Include a SQL comment stating the rule deliberately leaves pre-existing duplicates untouched (reason: production may hold them; handling is a FOLLOW-UP).

```sql
perform pg_advisory_xact_lock(
  hashtextextended(new.user_id::text || '|' || new.drug || '|' || to_char(new.dose_date, 'YYYY-MM-DD'), 0)
);
if exists (
  select 1 from public.doses d
  where d.user_id = new.user_id and d.drug = new.drug
    and d.dose_date = new.dose_date and d.id <> new.id
) then
  raise exception using errcode = 'unique_violation', message = 'doses_same_drug_date';
end if;
return new;
```

#### 2. Database test

**File**: `supabase/tests/database/dose_duplicate_guard.test.sql` (new)

**Intent**: Prove the rule in the repo's pgTAP style (one transaction, rolled back, two seeded accounts as in `rls_isolation.test.sql`).

**Contract**: assertions, as `authenticated` unless noted:

- A: first `ozempic` 2026-01-01 insert lives; the same insert again `throws_ok` `23505`.
- A: `mounjaro` 2026-01-01 lives (different drug, same day); `ozempic` 2026-01-02 lives (same drug, different day).
- B: `ozempic` 2026-01-01 lives (rule is per account).
- B inserting a row with A's `user_id`, `ozempic`, 2026-01-01 throws `42501` (RLS), not `23505`.
- Legacy duplicates (superuser, trigger disabled for setup, then re-enabled): two identical A rows for 2026-02-01 remain, count is 2; A can still delete one of them; a further identical insert by A throws `23505`.
- Update path (superuser, no update policy exists): changing a row's `dose_date` onto another row's key throws `23505`; updating a column outside the trigger list (e.g. `created_at`) lives.
- Canary: after `drop trigger doses_refuse_duplicate`, the duplicate insert lives (detector can fail).

### Success Criteria:

#### Automated Verification:

- Migration applies on the local stack: `npx supabase migration up` exits 0 and `public.doses` shows trigger `doses_refuse_duplicate`
- Database tests pass, including the new file: `npm run test:db`
- Migration applies over existing duplicates without changing them: in one rolled-back psql transaction on the local DB, drop the new trigger/function/index, insert two identical rows for a seeded user, run the migration file, then assert both rows are still present and a third identical insert fails with 23505
- Lint passes: `npm run lint`

#### Manual Verification:

- Run the read-only aggregate duplicate count from "Migration Notes" against the local DB and record the result in `decisions.md` (production run stays a human FOLLOW-UP)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Route message

### Overview

Turn the database refusal into the Polish catalogue message.

### Changes Required:

#### 1. Catalogue and mapping helper

**File**: `src/lib/errors.ts`

**Intent**: Add the user-facing code and a helper that maps a dose insert error to a catalogue code, mirroring `authErrorCode`.

**Contract**: `ERROR_MESSAGES.dose_duplicate = "Dawka tego leku z tą datą jest już zapisana."`; `export function doseSaveErrorCode(error: { code?: string } | null | undefined): ErrorCode` returns `"dose_duplicate"` for `code === "23505"`, else `"save_failed"`.

#### 2. Tests

**File**: `src/lib/errors.test.ts`

**Intent**: Pin the new wording in the existing `pins the Polish wording` test and cover the helper (23505 → `dose_duplicate`; other code, missing code and null → `save_failed`).

**Contract**: `ERROR_MESSAGES` snapshot gains `dose_duplicate`; new `describe("doseSaveErrorCode")`.

#### 3. Dose route

**File**: `src/pages/api/doses.ts`

**Intent**: On insert error, keep logging code and message, and redirect with `doseSaveErrorCode(error)` instead of the fixed `save_failed`.

**Contract**: `/dashboard?error=dose_duplicate` for a duplicate; `/dashboard?error=save_failed` for any other insert error; no raw error text in the URL (enforced by `src/lib/errors.test.ts:131-137`).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Database tests still pass: `npm run test:db`

#### Manual Verification:

- With `npm run preview` on the local stack and a throwaway confirmed account, a second `POST /api/doses` with the same drug and date redirects to `/dashboard?error=dose_duplicate`, the dashboard HTML contains "Dawka tego leku z tą datą jest już zapisana.", and the account still has exactly one such dose
- Two simultaneous `POST /api/doses` (parallel curl) with the same drug and date leave exactly one row
- A `POST /api/doses` with a different drug on the same date succeeds (`?success=1`)
- In a browser, submitting the dose form twice for the same drug and date shows the Polish message in the dashboard error alert
- A native Polish speaker confirms the wording "Dawka tego leku z tą datą jest już zapisana."

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation before proceeding. Rows 2.9 and 2.10 need a browser user and a native Polish speaker; in an unattended run leave them unticked and list them under `NEEDS HUMAN CHECK` in `decisions.md` with the exact steps/text.

---

## Testing Strategy

### Unit Tests:

- `doseSaveErrorCode`: 23505, another Postgres code, missing code, null.
- Catalogue snapshot includes `dose_duplicate`.

### Integration Tests:

- `supabase/tests/database/dose_duplicate_guard.test.sql` (rule, per-account scope, different drug allowed, RLS precedence, legacy duplicates untouched and still deletable, update path, canary).
- Existing `rls_isolation` and `account_deletion_cascade` tests keep passing.

### Manual Testing Steps:

1. Sign in with a throwaway account, save an Ozempic dose for today.
2. Save Ozempic for today again → Polish duplicate message, still one dose.
3. Save Mounjaro for today → saved.

## Performance Considerations

One indexed lookup and one advisory lock per dose write; negligible at this volume. The lock key is a 64-bit hash; a collision only serialises two unrelated writes.

## Migration Notes

- Forward-only, and safe over existing data: the migration creates a non-unique index, a function and a trigger; nothing validates or rewrites existing rows.
- Existing duplicates in production stay. The rule refuses only new writes that would add another row with the same key; the user can still delete either row.
- Read-only aggregate check (no per-user output) for a human to run against production before or after applying:

```sql
select count(*) as duplicate_groups, coalesce(sum(n - 1), 0) as extra_rows
from (select count(*) as n from public.doses group by user_id, drug, dose_date having count(*) > 1) g;
```

- Rollback: `drop trigger doses_refuse_duplicate on public.doses; drop function public.doses_refuse_duplicate(); drop index public.doses_user_drug_date_idx;` — the app keeps working (duplicates map back to normal saves).
- Deploy order: migration before or with the app code; the new route code without the migration simply never sees 23505.

## References

- Roadmap: `context/foundation/roadmap.md` (S-27, M-7)
- Decisions: `context/changes/dose-duplicate-guard/decisions.md`
- Test style: `supabase/tests/database/rls_isolation.test.sql`
- Mapping pattern: `src/lib/errors.ts:49-54` (`authErrorCode`)
- Prior dose-table migration: `supabase/migrations/20261005120000_widen_doses_drug.sql`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database rule

#### Automated

- [x] 1.1 Migration applies on the local stack: `npx supabase migration up` exits 0 and `public.doses` shows trigger `doses_refuse_duplicate` — 5eaebb5
- [x] 1.2 Database tests pass, including the new file: `npm run test:db` — 5eaebb5
- [x] 1.3 Migration applies over existing duplicates without changing them (rolled-back psql transaction check) — 5eaebb5
- [x] 1.4 Lint passes: `npm run lint` — 5eaebb5

#### Manual

- [x] 1.5 Run the read-only aggregate duplicate count against the local DB and record the result in `decisions.md` — 5eaebb5

### Phase 2: Route message

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 12a65eb
- [x] 2.2 Lint passes: `npm run lint` — 12a65eb
- [x] 2.3 Type check passes: `npx astro check` — 12a65eb
- [x] 2.4 Build passes: `npm run build` — 12a65eb
- [x] 2.5 Database tests still pass: `npm run test:db` — 12a65eb

#### Manual

- [x] 2.6 Second same-drug same-date POST redirects to `error=dose_duplicate`, dashboard shows the Polish message, one dose remains — 12a65eb
- [x] 2.7 Two simultaneous same-key POSTs leave exactly one row — 12a65eb
- [x] 2.8 Different drug on the same date saves — 12a65eb
- [ ] 2.9 Browser: submitting the form twice shows the Polish message in the error alert
- [ ] 2.10 Native Polish speaker confirms the duplicate message wording
