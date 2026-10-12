<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Dose Edit Implementation Plan

- **Plan**: context/changes/dose-edit/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-12
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Automated re-run on 2026-10-12 (before and after triage, same results): `npm run lint` clean; `npx astro check` 0 errors; `npm test` 204 pass; `npm run build` ok; `npm run test:db` PASS (67). Manual 1.4 and 2.6–2.9 have evidence in decisions.md; 2.10/2.11 stay unticked under NEEDS HUMAN CHECK. Plan-drift check: every planned item MATCH; one documented EXTRA (temporary open SELECT policy in the WITH CHECK canary).

## Findings

### F1 — Latest-dose lookup error is ignored in the update route

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/doses/update.ts:36
- **Detail**: `const { data: latest } = await latestDoseQuery(supabase)` drops `error`. A Supabase/network failure yields `latest = null` and the user sees `dose_invalid` ("Nieprawidłowy wpis dawki.") with nothing logged, while every other Supabase call in the dose routes logs code+message and maps to a save/delete error.
- **Fix**: Destructure `error`; if set, `console.error("dose latest lookup failed", { code, message })` and redirect `save_failed`; keep `dose_invalid` for "not the latest".
- **Decision**: FIXED — `update.ts` now destructures `error` from `latestDoseQuery`, logs `dose latest lookup failed` (code+message) and redirects `save_failed`; `dose_invalid` stays for "not the latest".

### F2 — 42501 assertion does not prove the migration's own WITH CHECK

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: supabase/tests/database/rls_isolation.test.sql:93
- **Detail**: Postgres also checks an updated row against SELECT policies, so `doses_select_own` alone rejects re-assigning a dose to B. The 42501 assertion would stay green if the migration had `with check (true)`; it proves the outcome, not the clause. The canary only fails with an extra open SELECT policy. Same class as rls-isolation-proof plan-review F1, account-deletion-cascade-proof impl-review F3 and this slice's plan-review F1 (assertion/canary passing for a reason other than the rule under test).
- **Fix**: Record as a recurring rule; the outcome (owner cannot hand a dose away) is still protected.
- **Decision**: ACCEPTED-AS-RULE: Prove each pgTAP guard fails when only its own rule is weakened — same class in rls-isolation-proof plan-review F1, account-deletion-cascade-proof impl-review F3, dose-edit plan-review F1; lesson only, outcome still protected.

### F3 — "Latest dose only" is an app-level guard; owner can update any own column via REST

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/doses/update.ts:36-46, supabase/migrations/20261012130000_doses_update_own.sql
- **Detail**: Check-then-update is two statements (race), and the policy lets an owner with their own JWT update any of their rows and columns (e.g. `created_at`). Only the owner's data is affected; `user_id` is locked by WITH CHECK and the duplicate trigger still runs.
- **Fix**: Optionally `grant update (drug, dose_date)` column-level.
- **Decision**: SKIPPED — observation; no matching class in lessons.md or other reviews. Recorded as FOLLOW-UP in decisions.md (column-level grant).

### F4 — Disclosure has no visible open/closed cue; two forms share the same labels

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dashboard.astro:210-230
- **Detail**: `<summary>` styled `flex` drops the native marker in Chromium/WebKit; the edit form and the next-dose form have no accessible names and repeat "Lek"/"Data dawki". After a failed edit the page re-renders with `<details>` closed.
- **Fix**: Add an `aria-hidden` chevron rotated on `group-open:` and an `aria-label` per form.
- **Decision**: SKIPPED — observation; no matching class in lessons.md or other reviews. Visual/screen-reader check added to NEEDS HUMAN CHECK 2.10 in decisions.md.

### F5 — Unit test re-implements the latest-dose ordering

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/services/cycle.test.ts:109-128
- **Detail**: The test sorts by `dose_date` only rather than the real `dose_date desc, created_at desc`; the real ordering is proven in pgTAP (dose_duplicate_guard.test.sql). Harmless here because dates differ.
- **Fix**: Comment that ordering is covered in pgTAP.
- **Decision**: SKIPPED — observation; no matching class in lessons.md or other reviews.
