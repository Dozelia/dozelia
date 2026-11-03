# Route Error Paths and Server-Side Input Limits Implementation Plan

## Overview

Test-plan Phase 4 (`context/foundation/test-plan.md:86`, risks R6 and R8). Build a hermetic seam that runs API route handlers under plain Vitest with a stubbed Supabase client, then prove for every route that a failing database call ends in an error redirect (never `success=`) and is logged with its code. Fix the swallowed errors research found, test-first, each as its own step. Pin zod range limits from domain rules, and make the summary CSV export neutralise formula cells. Finish by writing the route-handler recipe into test-plan §6.6.

## Current State Analysis

- 14 route files under `src/pages/api/`. The 11 data routes already check `error`, log `{ code, message }` and redirect with an error code (research §1 table). Nothing tests this; only smoke covers the happy paths (`test-plan.md:68`).
- Swallowed errors (research §1, §2):
  - `src/pages/api/auth/signout.ts:7` and `src/pages/api/account/delete.ts:42` ignore the `signOut()` result.
  - `src/middleware.ts:17-19` ignores the `getUser()` error.
  - `src/pages/dashboard.astro:56-73` destructures only `data` from 6 lookups. Profile, latest dose, meals and history failures render as "no profile / no dose / no meals / empty history", and nothing is logged.
  - `src/pages/weight.astro:17-25` logs, then renders an empty history.
  - `src/pages/profile.astro:30-45` logs, then renders a blank form. Saving that form overwrites the stored dietary exclusions and the protein opt-out.
- Validation gaps (research §4):
  - `DoseFieldsSchema` (`src/lib/services/doses.ts:12-15`) has no real-calendar check, so `2026-02-31` reaches Postgres and comes back as `save_failed`.
  - Neither dose nor weight dates have a lower bound.
- CSV: `csvField` (`src/lib/services/summary-export.ts:13-15`) does not neutralise a leading `= + - @`, tab or CR.
- Seam: proven by a deleted spike (research §3). A factory `vi.mock("@/lib/supabase")` keeps `astro:env/server` from ever loading. Virtual `astro:middleware` can be mocked the same way.

## Desired End State

- `npm test` runs route tests in `src/test/routes/`. For every Supabase call in every API route, one test forces that call to fail. Each test asserts the `Location` is the route's page with `error=<a key of ERROR_MESSAGES>` and no `success=`, and that `console.error` was called with an object whose `code` equals the forced code.
- Dashboard, weight and profile load through service functions that return a `failed` flag. When a lookup fails, the page shows a "could not load" message instead of an empty state or a blank, saveable form, and every failed lookup is logged with its code.
- Dose and weight dates outside [`2000-01-01`, today in Warsaw], and impossible calendar dates, are rejected with `date_invalid` / the existing future codes. Tests pin the weight, nausea, share and id limits at their boundaries.
- No exported CSV cell starts with `=`, `+`, `-`, `@`, tab or CR.
- test-plan.md §6.6 holds the recipe. §4 Phase 4 and the R6/R8 statuses are updated.

### Key Discoveries:

- Reference route shape: `src/pages/api/doses.ts:30-42`. Error mappers: `src/lib/errors.ts:248-254`. The code catalogue `ERROR_MESSAGES` is at `src/lib/errors.ts:4-46`.
- Files under `src/pages/` become Astro endpoints (except names prefixed with `_`), so route tests must live outside `src/pages/`.
- `vitest.config.ts:4` explains why there is no `getViteConfig`: the Astro Container API is not an option.
- Already-correct page patterns to copy: `src/pages/summary.astro:40-78` (per-section `failed` plus `SUMMARY_COPY.*Failed`) and `src/pages/timeline.astro:28-42`.
- `copy-scan.repo.test.ts:18-20` scans pages, components, `errors.ts` and some services. New Polish copy goes in `src/lib/errors.ts`. `src/test/` is not scanned.
- auth-js `signOut()` clears the local session even when the server call fails (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:3441-3444`). The redirect to `/` stays. The fix is only to log the error.

## What We're NOT Doing

- Share-link creation cap. It stays the recorded FOLLOW-UP (`context/archive/2026-10-31-summary-share-revoke/decisions.md:21`). It needs a DB trigger plus pgTAP on local Supabase, and a product number.
- A DB CHECK for the new date floor. The floor is zod only. The lesson "Change SQL check constraints and their TS source together" covers sets already checked on both sides, which this floor is not.
- Delete routes answering `success` when 0 rows match (`doses/delete.ts:39`, `weights/delete.ts:43`). That is R1 (Phase 3, cross-account).
- `profile.ts` update with 0 rows. The `handle_new_user` trigger guarantees the row.
- Logging in `taper.astro`: it is already logged and its fallback is harmless.
- Changing the middleware redirect on a `getUser()` outage. It still sends the user to sign-in; it only gains a log.
- Testing `summary/share.astro` POST and other `.astro` frontmatter directly. Only the extracted loaders are tested.
- Running the app, smoke or Supabase.

## Implementation Approach

- **Seam**:
  - Test-only harness `src/test/route-harness.ts`: a configurable stub Supabase client, a fake `APIContext`, and assertion helpers.
  - Each route test file calls `vi.mock("@/lib/supabase", …)` (and `@/lib/supabase-admin` or `astro:middleware` where needed) with a factory that returns the harness's `createClient`.
  - No production code changes for the seam.
- **Characterisation first**: route tests for the already-correct routes arrive green. Each phase therefore has a deliberate-break step (`test-plan.md:162`) that removes or alters the protected branch and checks that exactly the expected test goes red.
- **Fixes test-first**: each swallowed error and validation gap gets a red test first, then the smallest fix.
- **Pages**: extract the load step of each page into a service function that takes the client (the existing `*Query` pattern in `src/lib/services/`), so the same stub client drives it.

## Critical Implementation Details

- **Mock hoisting**: `vi.mock` is hoisted above imports, so its factory cannot close over a normal import. Reach the harness through an async import inside the factory, and make a per-test configuration on the harness the only shared state. Reset it in `beforeEach`. Contract shape:

  ```ts
  vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);
  import { POST } from "@/pages/api/doses";
  // in a test: stub.fail("doses", "insert", { code: "XX000", message: "boom" });
  ```

- **Two calls in one route**: `nausea.ts` branches between upsert and delete, and `export.ts` makes 3 reads. The stub must key results by table and operation, not by table alone. Otherwise a "fail delete" config also fails the upsert, and the test proves the wrong branch.
- **The no-session case is not an error to log**: `getUser()` without a session returns an `AuthSessionMissingError`. The middleware log must skip it (use the auth-js `isAuthSessionMissingError` re-exported by `@supabase/supabase-js`, or `error.name`). Otherwise every anonymous request logs.
- **Clinical fallback stays deliberate** (lessons.md:68-73): on the dashboard, a failed latest-weight lookup keeps the documented fallback to the profile weight for the protein target, and a failed nausea-today lookup keeps "not ticked". Both are now logged with their code; the user-visible fallback is a deliberate choice of this plan.

## Phase 1: Route-test seam and the dose-save proof

Mode: `/10x-implement` (infrastructure; the first test is characterisation and arrives green).

### Overview

Build the harness and one forced-failure test for `POST /api/doses`.

### Changes Required:

#### 1. Route harness

**File**: `src/test/route-harness.ts` (new)

**Intent**: One place that makes route handlers runnable under plain Vitest, so each route test is a few lines.

**Contract**:

- `supabaseModule = { createClient, createAnonClient }`, plus an admin equivalent for `@/lib/supabase-admin`.
- A stub client:
  - `from(table)` returns a chainable, thenable builder covering `insert/update/upsert/delete/select/eq/is/order/range/limit/single/maybeSingle`. It resolves to the result configured for `(table, operation)`; the default is success with an empty `data` array or `null`.
  - `auth.signInWithPassword/signUp/signOut/getUser` and `auth.admin.deleteUser` are `vi.fn`s with configurable results.
  - A `calls` log of `(table, operation, filters)`.
- `stub.fail(table, op, error)` and `stub.unconfigured()` (makes `createClient` return `null`).
- `routeContext({ method, url, form, user })` returns an `APIContext`-cast object with `request`, `cookies: {}`, `locals: { user }`, and a `redirect(path, status = 302)` that returns a `Response` with `Location`.
- `expectErrorRedirect(response, page)` asserts that `Location` starts with `page?`, that its `error` (or `delete_error`) param is a key of `ERROR_MESSAGES`, and that it has no `success` param.
- `expectLoggedCode(spy, code)` checks the `console.error` spy for a call whose object argument has that `code`.

#### 2. Dose-save proof

**File**: `src/test/routes/doses.route.test.ts` (new)

**Intent**: Prove the seam end to end on the route the test plan names.

**Contract**: For a valid form and a signed-in user, `doses.insert` failing with `XX000` must give `/dashboard?error=save_failed` and log code `XX000`, and failing with `23505` must give `error=dose_duplicate` and log code `23505`. A happy-path case checks `success=1`, so the stub's default is proven too.

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes/doses.route.test.ts` passes
- `npm test` passes (466 existing tests plus the new ones)
- `npm run lint` passes
- `npx astro check` passes
- `npm run build` passes, and `dist/` contains no `route-harness` or `*.route.test` entry

#### Manual Verification:

- Deliberate break: in `src/pages/api/doses.ts` change the error branch to redirect `?success=1`. Exactly the two forced-failure cases go red. Then delete the `console.error` line: exactly the log assertions go red. Revert both.

**Implementation Note**: pause after this phase for confirmation of the deliberate-break step before proceeding.

---

## Phase 2: Dose and nausea routes

Mode: `/10x-implement` (characterisation).

### Overview

Forced-failure tests for every Supabase call in `doses/update.ts`, `doses/delete.ts` and `nausea.ts`.

### Changes Required:

#### 1. Dose route tests

**File**: `src/test/routes/doses.route.test.ts`

**Intent**: Cover update and delete.

**Contract**:

- `doses.update` failing gives `/dashboard?error=save_failed` (or `dose_duplicate` for 23505) and is logged with its code.
- `doses.delete` failing gives `error=dose_delete_failed` and is logged with its code.
- Update matching 0 rows gives `error=dose_invalid` (not success).

#### 2. Nausea route tests

**File**: `src/test/routes/nausea.route.test.ts` (new)

**Intent**: Cover both branches separately.

**Contract**:

- `nausea=1` with `nausea_days.upsert` failing gives `error=nausea_save_failed` and is logged.
- No `nausea` field with `nausea_days.delete` failing gives the same.
- The stub records that the failing call was the intended operation.

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: in `src/pages/api/nausea.ts` swap the success and error redirects. Exactly the nausea failure tests go red. In `doses/update.ts` remove the `data.length === 0` branch: exactly the 0-rows test goes red. Revert both.

---

## Phase 3: Weight and profile routes

Mode: `/10x-implement` (characterisation).

### Overview

Forced-failure tests for `weights.ts`, `weights/update.ts`, `weights/delete.ts` and `profile.ts`.

### Changes Required:

#### 1. Weight route tests

**File**: `src/test/routes/weights.route.test.ts` (new)

**Intent**: Cover create, update and delete.

**Contract**:

- `weight_entries.insert` or `update` failing gives `/weight?error=save_failed` (or `weight_duplicate` for 23505).
- `weight_entries.delete` failing gives `error=weight_delete_failed`.
- Update matching 0 rows gives `weight_invalid`.
- Every failure is logged with its code.

#### 2. Profile route tests

**File**: `src/test/routes/profile.route.test.ts` (new)

**Intent**: Cover the profile save.

**Contract**: `profiles.update` failing gives `/profile?error=save_failed` and is logged with its code.

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: in `src/pages/api/weights.ts` replace `weightSaveErrorCode(error)` with the literal `weight_saved` success redirect. Exactly the weight-insert failure tests go red. Revert.

---

## Phase 4: Summary, share-revoke, account and auth routes

Mode: `/10x-implement` (characterisation).

### Overview

Forced-failure tests for `summary/export.ts`, `summary/shares/revoke.ts`, `account/delete.ts`, `auth/signin.ts` and `auth/signup.ts`.

### Changes Required:

#### 1. Summary tests

**File**: `src/test/routes/summary.route.test.ts` (new)

**Intent**: Cover the export's all-or-nothing rule and revoke.

**Contract**:

- For each of `doses`, `weight_entries` and `nausea_days`, a failing read gives `/summary?error=export_failed`, no CSV body, and a log containing that kind and its code.
- A thrown read is also redirected and logged. The thrown error carries no code, so the test asserts the kind-specific log message, not a code.
- Revoke: `summary_shares.update` failing gives `error=share_revoke_failed` and is logged. 0 rows gives `share_not_active`.

#### 2. Account and auth tests

**File**: `src/test/routes/account-auth.route.test.ts` (new)

**Intent**: Cover account deletion and the auth routes.

**Contract**:

- `admin.auth.admin.deleteUser` failing gives `/profile?delete_error=account_delete_failed` and is logged with its code.
- `signInWithPassword` / `signUp` failing with an unmapped code gives `error=unexpected` and is logged with that code.
- A mapped code (e.g. `invalid_credentials`) gives its mapped error and is not logged. This pins the existing rule that user errors stay out of logs (`signin.ts:18-21`).

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: in `src/pages/api/summary/export.ts` drop `nausea.error` from the combined `if`. Exactly the nausea-read export test goes red. Revert.

---

## Phase 5: Swallowed errors in auth routes and middleware (test-first)

Mode: `/10x-tdd`. First red test: "`POST /api/auth/signout` logs the `signOut()` error with its code."

### Overview

Three swallowed errors, each its own red-green step.

### Changes Required:

#### 1. Sign-out logs its error

**File**: `src/pages/api/auth/signout.ts`, test in `src/test/routes/account-auth.route.test.ts`

**Intent**: A failed server sign-out leaves the refresh token valid. Log it with its code and keep the redirect to `/` (auth-js has already cleared the local session).

**Contract**: When `auth.signOut` resolves `{ error }`, `console.error("auth signout failed", { code, status, message })` runs and the redirect is still `/`.

#### 2. Account deletion logs a failed sign-out

**File**: `src/pages/api/account/delete.ts:42`, same test file

**Intent**: Same rule after a successful deletion. The user is already deleted, so the redirect `/?deleted=1` is kept.

**Contract**: A `signOut` error after a successful `deleteUser` is logged with its code, and the redirect is unchanged.

#### 3. Middleware logs a failed `getUser()`

**File**: `src/middleware.ts`, test in `src/test/routes/middleware.route.test.ts` (new; mocks `astro:middleware` with `defineMiddleware: (fn) => fn`)

**Intent**: An auth outage is currently indistinguishable from being signed out. Log it, except for the normal no-session case.

**Contract**:

- `getUser` returning an error other than `AuthSessionMissingError` logs `{ code, status, message }`.
- An `AuthSessionMissingError` logs nothing.
- In both cases the protected-route redirect to `/auth/signin` is unchanged.

### Success Criteria:

#### Automated Verification:

- Each of the three new tests was seen red before its fix (recorded in the step's commit message or the Progress note)
- `npx vitest run src/test/routes` passes
- `npm test`, `npm run lint` and `npx astro check` pass

#### Manual Verification:

- Deliberate break: remove the session-missing guard in `src/middleware.ts`. Exactly the "no session logs nothing" test goes red. Revert.

---

## Phase 6: Page loaders show a failed state instead of an empty one (test-first)

Mode: `/10x-tdd`. First red test: "`loadWeightHistory` returns `failed: true` and logs the code when the history lookup errors."

### Overview

Move the load step of `weight.astro`, `profile.astro` and `dashboard.astro` into service functions. Then make a failed lookup visible and logged. Each page is its own step, smallest first.

### Changes Required:

#### 1. Weight history loader

**File**: `src/lib/services/weights.ts` (+ `weights.test.ts`), `src/pages/weight.astro`

**Intent**: A failed history lookup must not look like "no entries yet".

**Contract**:

- `loadWeightHistory(supabase, logLabel)` returns `{ view, failed }` and logs `{ code, message }` on error.
- `weight.astro` renders `SUMMARY_COPY.weightsFailed` instead of the empty history and the chart when `failed`, and keeps the entry form.

#### 2. Profile loader

**File**: `src/lib/services/profile.ts` (new, + test), `src/pages/profile.astro`

**Intent**: A failed profile lookup must not render a blank form that would overwrite stored exclusions on save.

**Contract**:

- `loadProfile(supabase, userId)` returns `{ profile, failed }`. `PGRST116` gives `{ profile: null, failed: false }` (no row yet, as today). Any other error gives `failed: true` and is logged with its code.
- When `failed`, `profile.astro` shows a destructive alert with new copy `PROFILE_COPY.loadFailed` (Polish, in `src/lib/errors.ts`) and does not render `ProfileForm`. `DeleteAccountForm` stays.

#### 3. Dashboard loader

**File**: `src/lib/services/dashboard.ts` (new, + test), `src/pages/dashboard.astro`

**Intent**: Every one of the 6 lookups at `dashboard.astro:56-73` destructures and logs its error. Lookups whose failure currently shows a false empty state get a failed state.

**Contract**:

- `loadDashboard(supabase, userId, todayIso)` returns the same data the page uses now, plus `failed: { profile, dose, meals, history }` booleans. Every failed lookup is logged with `{ code, message }` under a per-lookup label.
- Page behaviour:
  - `failed.profile` → `DASHBOARD_COPY.profileFailed` replaces the "enter your weight" prompt, and the plan is not shown.
  - `failed.dose` or `failed.history` → `SUMMARY_COPY.dosesFailed` replaces the no-dose state / the empty history.
  - `failed.meals` → `DASHBOARD_COPY.mealsFailed` replaces "no meals".
  - A failed nausea-today lookup keeps "not ticked" and a failed latest-weight lookup keeps the profile-weight fallback (deliberate, see Critical Implementation Details). Both are logged.
- New copy goes in `src/lib/errors.ts`.

### Success Criteria:

#### Automated Verification:

- Each loader's failure test was seen red before the loader handled the error
- `npx vitest run src/lib/services` passes
- `npm test` (including `copy-scan`, `color-scan` and `dashboard-hierarchy` repo tests), `npm run lint` and `npx astro check` pass
- `npm run build` passes

#### Manual Verification:

- Deliberate break: in `loadDashboard` drop the `meals` error check. Exactly the meals-failed test goes red. Revert.
- NEEDS HUMAN CHECK (native speaker): the new strings `PROFILE_COPY.loadFailed`, `DASHBOARD_COPY.profileFailed` and `DASHBOARD_COPY.mealsFailed` read naturally. Record them in `context/changes/route-error-paths/decisions.md` per lessons.md:40-45.
- NEEDS HUMAN CHECK (browser user): with local Supabase stopped mid-session, `/weight`, `/profile` and `/dashboard` show the failed messages and `/profile` shows no editable form.

---

## Phase 7: Server-side input limits (test-first)

Mode: `/10x-tdd`. First red test: "`DoseFieldsSchema` rejects `2026-02-31` with `date_invalid`."

### Overview

Pin limits from the domain, not from the current schema. Fix the gaps the tests expose.

Expected limits (decision record in the brief):

- **Calendar dates** (dose `dose_date`, weight `entry_date`): a real calendar date, `>= 2000-01-01`, and `<= todayInWarsaw`. Out of range gives `date_invalid`. A future date keeps `date_in_future` / `weight_date_in_future`. Boundary cases: `1999-12-31` rejected; `2000-01-01` accepted; today accepted; tomorrow (Warsaw) rejected; `2026-02-29` rejected (not a leap year); `2024-02-29` accepted. Cases that depend on "today" pin the clock with `vi.useFakeTimers()` + `vi.setSystemTime()`, including a time between 00:00 and 02:00 Warsaw (lessons.md:12-17).
- **Weight** (log, profile weight and goal): 30–300 kg, at most one decimal, dot decimal only. `29.9` and `300.1` give `weight_range`. `30`, `300` and `82.5` are accepted. `-50`, `1e2`, `82,5`, `82.55` and an empty string give `weight_format` (an empty goal stays allowed).
- **Nausea toggle**: `"1"`, `"0"` and absent are accepted. `"2"` and `"true"` give `nausea_invalid`.
- **Share**: `lifetime_days` must be in {1, 7, 14} (`"30"` and `"0"` give `share_lifetime_invalid`). Consent must be `"1"`.
- **Ids**: a non-uuid gives the route's `*_invalid` code.

### Changes Required:

#### 1. Shared date rule

**File**: `src/lib/services/cycle.ts` (+ `cycle.test.ts`)

**Intent**: One source for "a valid entry date" so doses and weights cannot drift.

**Contract**: Export `EARLIEST_ENTRY_DATE = "2000-01-01"` and `isRealCalendarDate` (moved from `src/lib/services/weights.ts:18-22`).

#### 2. Dose and weight schemas

**File**: `src/lib/services/doses.ts`, `src/lib/services/weights.ts` (+ their tests)

**Intent**: Apply the calendar check and the floor to both schemas, with the existing error codes.

**Contract**: `DoseFieldsSchema.dose_date` and `WeightFieldsSchema.entry_date` reject non-calendar dates and dates before `EARLIEST_ENTRY_DATE` with `date_invalid`. The future check is unchanged.

#### 3. Limit tests for the other schemas

**File**: `src/lib/services/weights.test.ts`, `nausea.test.ts`, `summary-share.test.ts`, and `src/test/routes/profile.route.test.ts` (the profile schema is local to `src/pages/api/profile.ts`, so it is tested through the route)

**Intent**: Pin the boundaries listed above.

**Contract**: Each case asserts the exact error code via `validationErrorCode`. At the route level, an out-of-range weight posted to `/api/profile` or `/api/weights` gives `error=weight_range` and the stub records no database call.

### Success Criteria:

#### Automated Verification:

- The `2026-02-31` dose test and the `1999-12-31` dose and weight tests were seen red before the schema change
- `npx vitest run src/lib/services src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: change `EARLIEST_ENTRY_DATE` to `"1900-01-01"`. Exactly the `1999-12-31` cases go red. Revert.

---

## Phase 8: CSV formula neutralisation (test-first)

Mode: `/10x-tdd`. First red test: "`buildSummaryCsv` writes a cell that starts with `=` with a leading `'`."

### Overview

Make the export unable to carry a spreadsheet formula, whatever reaches `buildSummaryCsv`.

### Changes Required:

#### 1. `csvField` neutralisation

**File**: `src/lib/services/summary-export.ts` (+ `summary-export.test.ts`)

**Intent**: Follow OWASP CSV-injection guidance. A cell whose first character is `=`, `+`, `-`, `@`, tab (U+0009) or CR (U+000D) gets a leading `'`, then the existing RFC 4180 quoting applies.

**Contract**:

- `buildSummaryCsv` output: for crafted inputs (`dose_date: "=HYPERLINK(\"x\")"`, `"+1"`, `"-1"`, `"@SUM(A1)"`, `"\tX"`, `"\rX"`), no cell starts with one of those characters, and the original text follows the `'`.
- Ordinary cells (ISO dates, drug labels, `82,5`, header copy) are byte-identical to today, pinned against the existing expected output in `summary-export.test.ts`.

### Success Criteria:

#### Automated Verification:

- The `=` test was seen red before the change
- `npx vitest run src/lib/services/summary-export.test.ts` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: remove `@` from the neutralised set. Exactly the `@SUM` case goes red. Revert.

---

## Phase 9: Route-handler recipe and test-plan status

Mode: `/10x-implement`.

### Overview

Record the recipe so later routes get tests the same way.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Replace "### 6.6 Route-handler test — TBD" with the recipe, and update the statuses.

**Contract**:

- §6.6 contains:
  - Location: `src/test/routes/<area>.route.test.ts`, never under `src/pages/`.
  - Harness: `src/test/route-harness.ts`.
  - The `vi.mock` line for `@/lib/supabase`, `@/lib/supabase-admin` and `astro:middleware`.
  - One forced failure per Supabase call, keyed by table and operation.
  - The two assertions: error redirect, never `success=`; logged with code.
  - Page loaders go in `src/lib/services/` and return `failed`.
  - The deliberate-break rule.
  - Command: `npx vitest run src/test/routes`.
- §3 Baseline row "Route handlers" changes to the new layer.
- R6 and R8 statuses change to `covered`. R8 notes the share-creation cap as an open FOLLOW-UP.
- §4 Phase 4 status changes to `done`.

### Success Criteria:

#### Automated Verification:

- `npx prettier --check context/foundation/test-plan.md` passes
- `grep -c "TBD, see §4 Phase 4" context/foundation/test-plan.md` prints 0

#### Manual Verification:

- A reader can add a test for a new route from §6.6 alone (checked by the reviewer of this change)

---

## Testing Strategy

### Unit Tests:

- Zod boundaries (Phase 7), CSV neutralisation (Phase 8), and page loaders with a stub client (Phase 6).

### Integration Tests:

- Hermetic route-handler tests (Phases 1–5): the real handler module, a stubbed Supabase, and a fake `APIContext`. No network.

### Manual Testing Steps:

1. Run the deliberate break of each phase and confirm exactly the named test goes red.
2. Native-speaker read of the new copy (Phase 6).
3. Optional browser check of the failed states with Supabase stopped (Phase 6).

## Performance Considerations

The route tests are in-process and use no network. The suite should stay around a second (`test-plan.md:63`).

## Migration Notes

No database migration. The new date floor applies to new writes only. Existing rows before 2000-01-01 (if any) stay readable, and editing such a row now requires a valid date.

## References

- Research: `context/changes/route-error-paths/research.md`
- Test plan: `context/foundation/test-plan.md:39,41,86,152,160-170`
- Lessons: `context/foundation/lessons.md:40-45,68-80`
- Pattern: `src/pages/api/doses.ts:30-42`, `src/pages/summary.astro:40-78`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Route-test seam and the dose-save proof

#### Automated

- [ ] 1.1 `npx vitest run src/test/routes/doses.route.test.ts` passes
- [ ] 1.2 `npm test` passes (466 existing tests plus the new ones)
- [ ] 1.3 `npm run lint` passes
- [ ] 1.4 `npx astro check` passes
- [ ] 1.5 `npm run build` passes, and `dist/` contains no `route-harness` or `*.route.test` entry

#### Manual

- [ ] 1.6 Deliberate break: dose route error branch redirects success / log removed, and exactly the matching tests go red; reverted

### Phase 2: Dose and nausea routes

#### Automated

- [ ] 2.1 `npx vitest run src/test/routes` passes
- [ ] 2.2 `npm test` and `npm run lint` pass

#### Manual

- [ ] 2.3 Deliberate break: nausea redirects swapped and dose-update 0-rows branch removed, and exactly the matching tests go red; reverted

### Phase 3: Weight and profile routes

#### Automated

- [ ] 3.1 `npx vitest run src/test/routes` passes
- [ ] 3.2 `npm test` and `npm run lint` pass

#### Manual

- [ ] 3.3 Deliberate break: weight insert error redirects success, and exactly the weight-insert failure tests go red; reverted

### Phase 4: Summary, share-revoke, account and auth routes

#### Automated

- [ ] 4.1 `npx vitest run src/test/routes` passes
- [ ] 4.2 `npm test` and `npm run lint` pass

#### Manual

- [ ] 4.3 Deliberate break: export ignores `nausea.error`, and exactly the nausea-read export test goes red; reverted

### Phase 5: Swallowed errors in auth routes and middleware (test-first)

#### Automated

- [ ] 5.1 Each of the three new tests was seen red before its fix
- [ ] 5.2 `npx vitest run src/test/routes` passes
- [ ] 5.3 `npm test`, `npm run lint` and `npx astro check` pass

#### Manual

- [ ] 5.4 Deliberate break: session-missing guard removed, and exactly the "no session logs nothing" test goes red; reverted

### Phase 6: Page loaders show a failed state instead of an empty one (test-first)

#### Automated

- [ ] 6.1 Each loader's failure test was seen red before the loader handled the error
- [ ] 6.2 `npx vitest run src/lib/services` passes
- [ ] 6.3 `npm test`, `npm run lint` and `npx astro check` pass
- [ ] 6.4 `npm run build` passes

#### Manual

- [ ] 6.5 Deliberate break: `loadDashboard` ignores the meals error, and exactly the meals-failed test goes red; reverted
- [ ] 6.6 NEEDS HUMAN CHECK: native-speaker read of the new failed-state copy
- [ ] 6.7 NEEDS HUMAN CHECK: browser check of the failed states with Supabase stopped

### Phase 7: Server-side input limits (test-first)

#### Automated

- [ ] 7.1 The `2026-02-31` dose test and the `1999-12-31` dose and weight tests were seen red before the schema change
- [ ] 7.2 `npx vitest run src/lib/services src/test/routes` passes
- [ ] 7.3 `npm test` and `npm run lint` pass

#### Manual

- [ ] 7.4 Deliberate break: `EARLIEST_ENTRY_DATE` moved to 1900-01-01, and exactly the `1999-12-31` cases go red; reverted

### Phase 8: CSV formula neutralisation (test-first)

#### Automated

- [ ] 8.1 The `=` test was seen red before the change
- [ ] 8.2 `npx vitest run src/lib/services/summary-export.test.ts` passes
- [ ] 8.3 `npm test` and `npm run lint` pass

#### Manual

- [ ] 8.4 Deliberate break: `@` removed from the neutralised set, and exactly the `@SUM` case goes red; reverted

### Phase 9: Route-handler recipe and test-plan status

#### Automated

- [ ] 9.1 `npx prettier --check context/foundation/test-plan.md` passes
- [ ] 9.2 `grep -c "TBD, see §4 Phase 4" context/foundation/test-plan.md` prints 0

#### Manual

- [ ] 9.3 A reader can add a test for a new route from §6.6 alone
