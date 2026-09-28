<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: First Dose to Meal Plan Implementation Plan

- **Plan**: `context/changes/first-dose-to-mealplan/plan.md`
- **Scope**: Full plan (Phase 1 of 3, Phase 2 of 3, Phase 3 of 3)
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-09-28
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

## Findings

### F1 — Future/malformed `dose_date` can drive `cycleDayForDose` negative

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: `src/pages/api/doses.ts:9`, `src/lib/services/mealplan.ts:4`
- **Detail**: `dose_date` is only regex-validated (`^\d{4}-\d{2}-\d{2}$`) with no upper bound at today. The dashboard's `<input type="date" max={todayIso}>` is client-side only and trivially bypassed via a direct `POST`. JS's `%` preserves the sign of the dividend (unlike Python's), so a future-dated `dose_date` produces a negative `diffDays` and `cycleDayForDose` can render `0` or negative instead of wrapping into `1..7` — a wrong cycle day (and therefore a wrong protein goal severity read) shown to the user for the app's core, health-adjacent calculation.
- **Fix A ⭐ Recommended**: Reject future dates at the API boundary — add a zod `.refine()` on `dose_date` requiring it to be `<= today` (server clock), alongside the existing regex.
  - Strength: Prevents the bad state from ever being persisted; matches the plan's own migration notes treating `doses` as a clean, trustworthy log.
  - Tradeoff: One more validation branch in `doses.ts`; needs a clear error message distinct from the format-regex one.
  - Confidence: HIGH — the existing `error.issues[0]?.message` pattern already supports multiple named validation failures.
  - Blind spot: Doesn't address a malformed-but-in-range date edge case (e.g. `2026-02-30`) — `Date.parse` on an invalid calendar date returns `NaN`, which `cycleDayForDose` would propagate as `NaN`; worth a follow-up if it matters.
- **Fix B**: Make `cycleDayForDose` itself defensive — `((diffDays % 7) + 7) % 7 + 1` always wraps into `1..7` regardless of sign.
  - Strength: Belt-and-suspenders; also protects any other future caller of this pure function.
  - Tradeoff: Doesn't stop a future-dated row from being persisted, or fix the underlying "why does this account have a dose dated tomorrow" data question — just hides the symptom in the display.
  - Confidence: MEDIUM — fixes the crash/nonsense-number risk but not the root data-integrity gap.
  - Blind spot: Whether any other planned feature (tapering plan, S-04) will read `doses.dose_date` and hit the same future-date assumption.
- **Decision**: FIXED via Fix A — added `.refine` rejecting `dose_date > today` in `src/pages/api/doses.ts`.

### F2 — Dose delete relies solely on RLS, no explicit ownership filter in the query

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: `src/pages/api/doses/delete.ts:31`
- **Detail**: `supabase.from("doses").delete().eq("id", parsed.data.dose_id)` has no explicit `.eq("user_id", user.id)` ownership filter, relying solely on the `doses_delete_own` RLS policy for authorization. This deviates from the established pattern (`profile.ts`'s `.update(...).eq("id", user.id)` always pairs an explicit filter with RLS as defense-in-depth). It is not exploitable today — `src/lib/supabase.ts` creates an anon-key, session-scoped client, so RLS is genuinely enforced — but a future switch to a service-role client anywhere in this path, or an RLS policy typo, would silently turn this into a cross-account delete with no second guard.
- **Fix**: Add `.eq("user_id", user.id)` to the delete query alongside the existing `.eq("id", parsed.data.dose_id)`.
- **Decision**: FIXED — added `.eq("user_id", user.id)` in `src/pages/api/doses/delete.ts`.

### F3 — UTC vs. local-time mismatch in cycle-day date diffing

- **Severity**: ⚪ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `src/lib/services/mealplan.ts:4`
- **Detail**: `Date.parse(doseDate)` parses a date-only string as UTC midnight while `today` (`new Date()`, passed from `dashboard.astro`) is local wall-clock time. Near a timezone boundary this can shift the computed cycle day by one. Low impact for a Poland-based MVP (one timezone, small offset), but worth a comment or a normalize-to-UTC-date fix if it starts mattering.
- **Fix**: Normalize both sides to UTC-midnight dates before diffing, e.g. derive `today`'s UTC date-only string the same way `dose_date` is stored.
- **Decision**: FIXED — `cycleDayForDose` now derives `today`'s local calendar date as a `YYYY-MM-DD` string and parses it the same way as `doseDate` before diffing, in `src/lib/services/mealplan.ts`.

### F4 — "Remove this dose" is an unconfirmed hard delete

- **Severity**: ⚪ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `src/pages/dashboard.astro:164-172`
- **Detail**: The only destructive action in this diff is a plain form `POST` with no client-side confirmation step. Consistent with the rest of the app's minimal-friction style (sign-out is the same pattern), and the NFR guardrail only requires correctability, not a confirmation step — but it's worth naming since it's the first delete-your-own-health-data action in the app.
- **Fix**: Optional — add a `confirm()` or a two-step "are you sure" only if this becomes a real usability complaint; not required by the plan or PRD.
- **Decision**: SKIPPED

### F5 — `meals_select_authenticated` doesn't follow the `<table>_<op>_own` naming convention

- **Severity**: ⚪ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: `supabase/migrations/20260928202417_create_doses_and_meals.sql:37`
- **Detail**: `doses`'s policies follow `doses_select_own`/`doses_insert_own`/`doses_delete_own`, matching `profiles`'s established `<table>_<op>_own` convention. `meals_select_authenticated` breaks that naming — but `meals` has no per-row owner (it's a shared catalog, not user-owned data), so the `_own` suffix wouldn't be accurate here. This is a reasonable, intentional adaptation, not a real deviation.
- **Fix**: None needed.
- **Decision**: SKIPPED

### F6 — Dashboard's three Supabase queries run sequentially

- **Severity**: ⚪ OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: `src/pages/dashboard.astro:22-45`
- **Detail**: The `profiles`, `doses`, and `meals` queries `await` one after another rather than via `Promise.all`. Not N+1 (each is a single bounded query), just avoidable added latency against the PRD's 1-2s NFR on the same page render.
- **Fix**: Wrap the three independent queries in `Promise.all` (they don't depend on each other's results).
- **Decision**: FIXED — `src/pages/dashboard.astro` now fires the `profiles`/`doses`/`meals` queries via `Promise.all`.

## Confirmed safe (not findings)

- `meals` RLS: only a `select` policy exists for `authenticated`; Postgres default-denies insert/update/delete for that role, and the seed `insert` in the migration runs under the elevated migration role, bypassing RLS. Writes are correctly unreachable from the app.
- `drug` CHECK constraint (`check (drug = 'ozempic')`) is correctly scoped to the single supported value, matching the `Drug` type.
- Empty-state handling (`maybeSingle()` for zero doses, `mealsData ?? []`, `filterMeals` on an empty array) is all correctly guarded — no crash paths found.
- No SQL injection, hardcoded secrets, or XSS risk — all Supabase queries use parameterized builders, Astro/JSX auto-escapes expressions.
- All "What We're NOT Doing" boundaries confirmed respected: `drug` hard-constrained to `'ozempic'` at both DB and API layers, no PATCH/update endpoint, no external nutrition API calls, no recipe/ingredient fields, no test runner introduced, no same-day duplicate blocking.
