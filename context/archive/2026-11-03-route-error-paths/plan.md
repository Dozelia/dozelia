# Route Error Paths and Server-Side Input Limits Implementation Plan

## Overview

Test-plan Phase 4 (`context/foundation/test-plan.md:86`, risks R6 and R8).

- **Seam:** build a hermetic seam that runs API route handlers under plain Vitest with a stubbed Supabase client.
- **R6:** prove for every API route that a failing database call ends in an error redirect (never `success=`) and is logged with its code. Fix, test-first, the route-level swallowed errors and the "success when nothing happened" cases.
- **R8:** pin zod limits from domain rules, and make the summary CSV neutralise formula cells.
- **Recipe:** finish by writing the route-handler recipe into test-plan §6.6.

Kept deliberately small. Page-level failed states (dashboard, weight and profile frontmatter) are deferred to a follow-up change; see "What We're NOT Doing".

## Current State Analysis

- 14 route files under `src/pages/api/`. The 11 data routes check `error`, log `{ code, message }` and redirect with an error code (research §1). Nothing tests this directly; smoke covers only happy paths (`test-plan.md:68`).
- Route-level gaps that tell the user "success", or log nothing:
  - `src/pages/api/doses/delete.ts:31-39` and `src/pages/api/weights/delete.ts:31-43` never count deleted rows. An id that is not the user's, or no longer exists, still redirects `success=dose_deleted` / `success=weight_deleted`. (Input from the cross-account research.)
  - `src/pages/api/auth/signout.ts:7` and `src/pages/api/account/delete.ts:42` ignore the `signOut()` result.
  - `src/middleware.ts:17-19` ignores the `getUser()` error.
- Validation gaps (research §4):
  - `DoseFieldsSchema` (`src/lib/services/doses.ts:10-16`) has no real-calendar check, so `2026-02-31` reaches Postgres and comes back as `save_failed`. Neither dose nor weight dates have a lower bound.
  - `DoseFieldsSchema` has no tests of its own. The mutation change dropped them, so they move here.
- CSV: `csvField` (`src/lib/services/summary-export.ts:13-15`) does not neutralise a leading `= + - @`, tab or CR.
- Seam: proven by a deleted spike (research §3). A factory `vi.mock("@/lib/supabase")` keeps `astro:env/server` from ever loading. Virtual `astro:middleware` can be mocked the same way.

## Desired End State

- `npm test` runs route tests in `src/test/routes/`. For every Supabase call in every API route, a test forces that call to fail. Each test asserts that `Location` is the route's page with `error=` (or `delete_error=`) set to a key of `ERROR_MESSAGES` and no `success=`, and that `console.error` received an object whose `code` equals the forced code.
- A delete that matches 0 rows redirects with an error code, never success.
- Sign-out, post-deletion sign-out and middleware `getUser()` failures are logged with their code.
- Dose and weight dates outside [`2000-01-01`, today in Warsaw], and impossible calendar dates, are rejected. `DoseFieldsSchema` and the weight, nausea, share and id limits are pinned at their boundaries.
- No exported CSV cell starts with `=`, `+`, `-`, `@`, tab or CR.
- test-plan.md §6.6 holds the recipe. §3, §4 Phase 4 and the R6/R8 statuses are updated.

### Key Discoveries:

- Reference route shape: `src/pages/api/doses.ts:30-42`. Error mappers: `src/lib/errors.ts:248-254`. Code catalogue: `ERROR_MESSAGES`, `src/lib/errors.ts:4-46`.
- The update routes already treat 0 rows as an error: `dose_invalid` (`doses/update.ts:49-51`) and `weight_invalid` (`weights/update.ts:49-51`). The delete fix reuses those codes, so no new copy is needed.
- Files under `src/pages/` become Astro endpoints (except names prefixed with `_`), so tests and the harness live in `src/test/`. `copy-scan.repo.test.ts:18-20` does not scan `src/test/`.
- `vitest.config.ts:4`: no `getViteConfig`, so the Astro Container API is not an option.
- auth-js `signOut()` clears the local session even when the server call fails (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:3441-3444`). The redirect to `/` stays; the fix only logs.

## What We're NOT Doing

- **Page-level failed states.** Research §2 found these:
  - `dashboard.astro:56-73`: 6 lookups whose errors are never checked.
  - `weight.astro:17-25`: logs the error, then renders an empty state.
  - `profile.astro:30-45`: logs the error, then renders a blank form that can be saved over stored data.

  The fixes need loader extraction, new Polish copy and a native-speaker check. They are deferred to a follow-up change, suggested id `page-load-error-states`. Phase 7 records them as a FOLLOW-UP in test-plan R6.

- **Share-link creation cap.** It stays the recorded FOLLOW-UP (`context/archive/2026-10-31-summary-share-revoke/decisions.md:21`).
- **DB CHECK for the date floor.** The floor is enforced in zod only.
- **`profile.ts` update with 0 rows.** The `handle_new_user` trigger guarantees the row exists.
- **Middleware redirect behaviour on an auth outage.** It still redirects; it only gains a log.
- **Running the app.** No app, smoke or Supabase runs.

## Implementation Approach

- **Seam:** a test-only harness, `src/test/route-harness.ts`, holds a configurable stub client, a fake `APIContext` and assertion helpers. Each route test file mocks `@/lib/supabase` (plus `@/lib/supabase-admin` / `astro:middleware` where needed) with a factory returning the harness module. No production code changes for the seam.
- **Characterisation tests:** route tests for already-correct routes arrive green, so each such phase has a deliberate-break step (`test-plan.md:162`) that must turn exactly the named test red.
- **Fixes:** each fix gets its own red test first, then the smallest change.

## Critical Implementation Details

- **Mock hoisting:** `vi.mock` is hoisted above imports, so its factory cannot close over a normal import. Reach the harness through an async import inside the factory. Keep per-test configuration on the harness and reset it in `beforeEach`.

  ```ts
  vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);
  import { POST } from "@/pages/api/doses";
  // in a test: stub.fail("doses", "insert", { code: "XX000", message: "boom" });
  ```

- **Two calls in one route:** `nausea.ts` branches between upsert and delete, and `export.ts` makes 3 reads. The stub keys results by table and operation, not by table alone.
- **No session is not an error:** `getUser()` without a session returns `AuthSessionMissingError`. The middleware log skips it (`isAuthSessionMissingError` from `@supabase/supabase-js`, or `error.name`). Otherwise every anonymous request would log.

## Phase 1: Route-test seam and the dose-save proof

Mode: `/10x-implement` (infrastructure; the first test is characterisation and arrives green).

### Overview

Build the harness and one forced-failure test for `POST /api/doses`.

### Changes Required:

#### 1. Route harness

**File**: `src/test/route-harness.ts` (new)

**Intent**: Make route handlers runnable under plain Vitest, so each route test is a few lines.

**Contract**:

- **Exported modules:** `supabaseModule = { createClient, createAnonClient }` and `supabaseAdminModule = { createAdminClient }`.
- **Stub client.** `from(table)` returns a chainable, thenable builder:
  - It covers `insert`, `update`, `upsert`, `delete`, `select`, `eq`, `is`, `order`, `range`, `limit`, `single` and `maybeSingle`.
  - It resolves to the result configured for `(table, operation)`. The default is success, with `data: []` for list operations and `null` otherwise.

  The client also has `auth.{signInWithPassword, signUp, signOut, getUser}` and `auth.admin.deleteUser` as `vi.fn`s with configurable results, and records a `calls` log.

- **Configuration helpers:** `stub.fail(table, op, error)`, `stub.rows(table, op, data)` and `stub.unconfigured()`. The last one makes `createClient` return `null`.
- **`routeContext({ method, url, form, user })`:** returns an object cast to `APIContext` with `request`, `cookies: {}`, `locals: { user }`, and `redirect(path, status = 302)`. The redirect returns a `Response` with a `Location` header.
- **`expectErrorRedirect(response, page, param = "error")`:** asserts that `Location` starts with `page?`, that the param value is a key of `ERROR_MESSAGES`, and that there is no `success` param.
- **`expectLoggedCode(spy, code)`:** asserts that a `console.error` call's object argument has that `code`.

#### 2. Dose-save proof

**File**: `src/test/routes/doses.route.test.ts` (new)

**Intent**: Prove the seam end to end on the route the test plan names.

**Contract**: with a valid form and a signed-in user:

- `doses.insert` failing with `XX000` gives `/dashboard?error=save_failed` and logs `XX000`.
- Failing with `23505` gives `error=dose_duplicate` and logs `23505`.
- The happy path gives `success=1`.

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes/doses.route.test.ts` passes
- `npm test` passes (existing suite plus the new tests)
- `npm run lint` passes
- `npx astro check` passes
- `npm run build` passes, and `dist/` contains no `route-harness` or `.route.test` entry

#### Manual Verification:

- Deliberate break: change the error branch in `src/pages/api/doses.ts` to redirect `?success=1`. Only the two forced-failure cases should go red. Then remove the `console.error` line: only the log assertions should go red. Revert both changes.

**Implementation Note**: pause after this phase for confirmation of the deliberate-break step before proceeding.

---

## Phase 2: Remaining routes — forced-failure tests

Mode: `/10x-implement` (characterisation).

### Overview

One forced failure per Supabase call in the other routes, grouped by area into test files.

### Changes Required:

#### 1. Dose and nausea

**File**: `src/test/routes/doses.route.test.ts`, `src/test/routes/nausea.route.test.ts` (new)

**Intent**: Cover dose update and delete, and both nausea branches.

**Contract**:

- `doses.update` failing gives `save_failed` (or `dose_duplicate` for 23505). Update with 0 rows gives `dose_invalid`.
- `doses.delete` failing gives `dose_delete_failed`.
- `nausea_days.upsert` failing (`nausea=1`) and `nausea_days.delete` failing (field absent) each give `nausea_save_failed`.
- Every failure is logged with its code.

#### 2. Weight and profile

**File**: `src/test/routes/weights.route.test.ts`, `src/test/routes/profile.route.test.ts` (new)

**Intent**: Cover the weight log and the profile save.

**Contract**:

- `weight_entries.insert` or `update` failing gives `save_failed` (or `weight_duplicate` for 23505). Update with 0 rows gives `weight_invalid`.
- `weight_entries.delete` failing gives `weight_delete_failed`.
- `profiles.update` failing gives `/profile?error=save_failed`.
- Every failure is logged with its code.

#### 3. Summary, account and auth

**File**: `src/test/routes/summary.route.test.ts`, `src/test/routes/account-auth.route.test.ts` (new)

**Intent**: Cover the export's all-or-nothing rule, revoke, account deletion and the auth routes.

**Contract**:

- **Export:** a failing `doses`, `weight_entries` or `nausea_days` read each gives `/summary?error=export_failed` with no CSV body, and is logged with that kind and its code. A thrown read is also redirected and logged; it has no code, so the test asserts the kind-specific message instead.
- **Revoke:** `summary_shares.update` failing gives `share_revoke_failed` and is logged. 0 rows gives `share_not_active`.
- **Account deletion:** `deleteUser` failing gives `/profile?delete_error=account_delete_failed` and is logged.
- **Sign-in / sign-up:** an unmapped auth code gives `error=unexpected` and is logged. A mapped code (`invalid_credentials`) gives its own code and is not logged (`signin.ts:18-21`).

### Success Criteria:

#### Automated Verification:

- `npx vitest run src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: in `src/pages/api/nausea.ts` swap the success and error redirects. Then in `src/pages/api/summary/export.ts` drop `nausea.error` from the combined `if`. Each time, only the matching tests should go red. Revert both changes.

---

## Phase 3: Route errors that reach neither the response nor the logs (test-first)

Mode: `/10x-tdd`. First red test: "`POST /api/doses/delete` for an id that matches no row redirects with `error=dose_invalid`, not `success=dose_deleted`."

### Overview

Four small fixes. Each one has its own red-green step.

### Changes Required:

#### 1. Delete with 0 rows is an error

**File**: `src/pages/api/doses/delete.ts`, `src/pages/api/weights/delete.ts`, tests in `doses.route.test.ts` / `weights.route.test.ts`

**Intent**: Never tell the user something was deleted when nothing was. Use the same 0-rows rule and codes as the update routes. Resolves observability audit finding **D1** (`context/audits/observability/2026-11-03_dose-log.md`, §5 dose-log); the middleware log in item 4 resolves finding **D2**.

**Contract**:

- The delete chains `.select("id")`.
- 0 rows gives `/dashboard?error=dose_invalid` / `/weight?error=weight_invalid`.
- A database error still gives `*_delete_failed`.
- 1 row still gives `success=*_deleted`.

#### 2. Sign-out logs its error

**File**: `src/pages/api/auth/signout.ts`, test in `account-auth.route.test.ts`

**Intent**: A failed server sign-out leaves the refresh token valid, so it must be logged. The redirect to `/` stays.

**Contract**: when `auth.signOut` resolves `{ error }`, the route calls `console.error("auth signout failed", { code, status, message })`. The redirect is still `/`.

#### 3. Account deletion logs a failed sign-out

**File**: `src/pages/api/account/delete.ts:42`, same test file

**Intent**: Same rule after a successful deletion.

**Contract**: a `signOut` error after a successful `deleteUser` is logged with its code. The redirect `/?deleted=1` is unchanged.

#### 4. Middleware logs a failed `getUser()`

**File**: `src/middleware.ts`, test in `src/test/routes/middleware.route.test.ts` (new; mocks `astro:middleware` with `defineMiddleware: (fn) => fn`)

**Intent**: Make an auth outage distinguishable from being signed out, in the logs.

**Contract**:

- A `getUser` error other than `AuthSessionMissingError` logs `{ code, status, message }`.
- `AuthSessionMissingError` logs nothing.
- In both cases a protected path still redirects to `/auth/signin`.

### Success Criteria:

#### Automated Verification:

- Each new test was seen red before its fix (noted in the commit message)
- `npx vitest run src/test/routes` passes
- `npm test`, `npm run lint` and `npx astro check` pass

#### Manual Verification:

- Deliberate break: remove `.select("id")` and the 0-rows branch from `weights/delete.ts`. Only the weight 0-rows test should go red. Then remove the session-missing guard from `src/middleware.ts`. Only the "no session logs nothing" test should go red. Revert both changes.

---

## Phase 4: Server-side input limits (test-first)

Mode: `/10x-tdd`. First red test: "`DoseFieldsSchema` rejects `2026-02-31` with `date_invalid`."

### Overview

Pin the limits that come from the domain, not from the current schema, and fix the gaps the tests expose. Tests that depend on "today" pin the clock with `vi.useFakeTimers()` and `vi.setSystemTime()`. They include an instant between 00:00 and 02:00 Warsaw time, when Warsaw's date differs from UTC (lessons.md:12-17).

Expected limits:

- **`DoseFieldsSchema`:**
  - `drug` is one of `ozempic`, `mounjaro` or `wegovy`. Missing or unknown gives `drug_required`.
  - `dose_date` must match `YYYY-MM-DD` (`2026-1-5` and `05.01.2026` give `date_invalid`) and be a real calendar date (`2026-02-31` and `2026-02-29` give `date_invalid`; `2024-02-29` is accepted).
  - It must be on or after `2000-01-01`: `1999-12-31` gives `date_invalid`.
  - Today in Warsaw is accepted. Tomorrow in Warsaw gives `date_in_future`, including at 00:30 Warsaw time, when UTC is still on the previous day.
- **`WeightFieldsSchema.entry_date`:** the same calendar and floor rules. The future gives `weight_date_in_future`.
- **Weight** (log, profile weight and goal):
  - `29.9` and `300.1` give `weight_range`. `30`, `300` and `82.5` are accepted.
  - `-50`, `1e2`, `82,5` and `82.55` give `weight_format`.
  - An empty goal is accepted.
- **Nausea toggle:** `"1"`, `"0"` and absent are accepted. `"2"` gives `nausea_invalid`.
- **Share:** `lifetime_days` outside {1, 7, 14} gives `share_lifetime_invalid`. Consent other than `"1"` gives `share_consent_required`.

### Changes Required:

#### 1. Shared date rule

**File**: `src/lib/services/cycle.ts` (+ `cycle.test.ts`)

**Intent**: One source for "a valid entry date", so doses and weights cannot drift apart.

**Contract**: export `EARLIEST_ENTRY_DATE = "2000-01-01"`, and move `isRealCalendarDate` here from `src/lib/services/weights.ts:18-22`.

#### 2. Dose and weight schemas

**File**: `src/lib/services/doses.ts` (+ new `doses.test.ts` cases), `src/lib/services/weights.ts` (+ `weights.test.ts`)

**Intent**: Apply the calendar check and the floor with the existing codes.

**Contract**: `dose_date` and `entry_date` reject non-calendar dates and dates before `EARLIEST_ENTRY_DATE` with `date_invalid`. The future checks are unchanged.

#### 3. Other limit tests

**File**: `weights.test.ts`, `nausea.test.ts`, `summary-share.test.ts`, and `src/test/routes/profile.route.test.ts` (the profile schema is local to the route)

**Intent**: Pin the boundaries listed above.

**Contract**:

- Each case asserts the exact code through `validationErrorCode`.
- At route level, an out-of-range weight posted to `/api/profile` gives `error=weight_range`, and the stub records no database call.

### Success Criteria:

#### Automated Verification:

- The `2026-02-31` dose test and the `1999-12-31` dose and weight tests were seen red before the schema change
- `npx vitest run src/lib/services src/test/routes` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break 1: change `EARLIEST_ENTRY_DATE` to `"1900-01-01"`. Only the `1999-12-31` cases should go red. Revert.
- Deliberate break 2: replace `todayInWarsaw(new Date())` in `DoseFieldsSchema` with the UTC date. Only the 00:30-Warsaw case should go red. Revert.

---

## Phase 5: CSV formula neutralisation (test-first)

Mode: `/10x-tdd`. First red test: "`buildSummaryCsv` writes a cell that starts with `=` with a leading `'`."

### Overview

Make the export unable to carry a spreadsheet formula, whatever reaches `buildSummaryCsv`.

### Changes Required:

#### 1. `csvField` neutralisation

**File**: `src/lib/services/summary-export.ts` (+ `summary-export.test.ts`)

**Intent**: Follow OWASP CSV-injection guidance. A cell whose first character is `=`, `+`, `-`, `@`, tab or CR gets a leading `'`. The existing RFC 4180 quoting then applies.

**Contract**:

- With crafted inputs (`"=HYPERLINK(\"x\")"`, `"+1"`, `"-1"`, `"@SUM(A1)"`, `"\tX"`, `"\rX"` as a `dose_date`), no output cell starts with any of those characters, and the original text follows the `'`.
- Ordinary output (ISO dates, drug labels, `82,5`, the header) stays byte-identical to the expectations already in `summary-export.test.ts`.

### Success Criteria:

#### Automated Verification:

- The `=` test was seen red before the change
- `npx vitest run src/lib/services/summary-export.test.ts` passes
- `npm test` and `npm run lint` pass

#### Manual Verification:

- Deliberate break: remove `@` from the neutralised set. Only the `@SUM` case should go red. Revert.

---

## Phase 6: Route-handler recipe and test-plan status

Mode: `/10x-implement`.

### Overview

Record the recipe so later routes get tests the same way.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Replace "### 6.6 Route-handler test — TBD" with the recipe, and update the statuses.

**Contract**:

- **§6.6 recipe:**
  - Location: `src/test/routes/<area>.route.test.ts`, never under `src/pages/`.
  - Harness: `src/test/route-harness.ts`.
  - The `vi.mock` lines for `@/lib/supabase`, `@/lib/supabase-admin` and `astro:middleware`.
  - One forced failure per Supabase call, keyed by table and operation.
  - The two assertions: an error redirect that is never `success=`, and the log with its code.
  - 0 rows on update or delete is an error.
  - The deliberate-break rule.
  - Command: `npx vitest run src/test/routes`.
- **§3 Baseline:** the "Route handlers" row names the new layer.
- **Risk statuses:**
  - R6 becomes `covered (routes)`, with a FOLLOW-UP note for `page-load-error-states` (dashboard, weight and profile).
  - R8 becomes `covered`, with the share-creation cap noted as an open FOLLOW-UP.
- **§4:** the Phase 4 status becomes `done`.

### Success Criteria:

#### Automated Verification:

- `npx prettier --check context/foundation/test-plan.md` passes
- `grep -c "TBD, see §4 Phase 4" context/foundation/test-plan.md` prints 0

#### Manual Verification:

- A reader can add a test for a new route from §6.6 alone (checked by the reviewer)

---

## Testing Strategy

### Unit Tests:

- Zod boundaries with a fixed clock (Phase 4) and CSV neutralisation (Phase 5).

### Integration Tests:

- Hermetic route-handler tests (Phases 1–3): the real handler module runs against a stubbed Supabase and a fake `APIContext`, with no network.

### Manual Testing Steps:

1. Run each phase's deliberate break and confirm that exactly the named test goes red, then revert.

## Performance Considerations

The tests run in-process with no network, so the suite should stay around one second (`test-plan.md:63`).

## Migration Notes

No database migration. The new date floor applies to new writes and edits only.

## References

- Research: `context/changes/route-error-paths/research.md`
- Test plan: `context/foundation/test-plan.md:39,41,86,152,160-170`
- Lessons: `context/foundation/lessons.md:12-17,68-80`
- Pattern: `src/pages/api/doses.ts:30-42`, `src/pages/api/doses/update.ts:36-53`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Route-test seam and the dose-save proof

#### Automated

- [x] 1.1 `npx vitest run src/test/routes/doses.route.test.ts` passes — 414c4b2
- [x] 1.2 `npm test` passes (existing suite plus the new tests) — 414c4b2
- [x] 1.3 `npm run lint` passes — 414c4b2
- [x] 1.4 `npx astro check` passes — 414c4b2
- [x] 1.5 `npm run build` passes, and `dist/` contains no `route-harness` or `.route.test` entry — 414c4b2

#### Manual

- [x] 1.6 Deliberate break: dose route error branch redirects success / log removed, and only the matching tests go red; reverted (result: success-redirect break → 2 of 3 red, the save_failed and dose_duplicate cases; log-line removal → the same 2 red; happy path stayed green; doses.ts restored, no diff) — 414c4b2

### Phase 2: Remaining routes — forced-failure tests

#### Automated

- [ ] 2.1 `npx vitest run src/test/routes` passes — deferred (follow-up): minimal delivery for the course lessons
- [ ] 2.2 `npm test` and `npm run lint` pass — deferred (follow-up): minimal delivery for the course lessons

#### Manual

- [ ] 2.3 Deliberate break: nausea redirects swapped and export ignores `nausea.error`, and only the matching tests go red; reverted — deferred (follow-up): minimal delivery for the course lessons

### Phase 3: Route errors that reach neither the response nor the logs (test-first)

#### Automated

- [x] 3.1 Each new test was seen red before its fix (red first: dose-delete 0 rows → got success, weight-delete 0 rows → got success, signout and account-delete signOut → no log with code, middleware getUser → no log; each failed on its assertion before the fix) — bd917f3
- [x] 3.2 `npx vitest run src/test/routes` passes — bd917f3
- [x] 3.3 `npm test`, `npm run lint` and `npx astro check` pass — bd917f3

#### Manual

- [x] 3.4 Deliberate break: weight-delete 0-rows branch and middleware session guard removed, and only the matching tests go red; reverted (result: weight-delete 0-rows branch + select removed → only "weight_invalid when no row was deleted" red, 1 of 3; middleware guard removed → only "logs nothing when there is simply no session" red, 1 of 2; also dose-delete 0-rows → success → only the dose_invalid case red, 1 of 6; signout log removed → only the signout case red, 1 of 2; every file restored with git checkout, no diff) — bd917f3

### Phase 4: Server-side input limits (test-first)

#### Automated

- [ ] 4.1 The `2026-02-31` dose test and the `1999-12-31` dose and weight tests were seen red before the schema change — deferred (follow-up): minimal delivery for the course lessons
- [ ] 4.2 `npx vitest run src/lib/services src/test/routes` passes — deferred (follow-up): minimal delivery for the course lessons
- [ ] 4.3 `npm test` and `npm run lint` pass — deferred (follow-up): minimal delivery for the course lessons

#### Manual

- [ ] 4.4 Deliberate break 1: `EARLIEST_ENTRY_DATE` moved to 1900-01-01, and only the `1999-12-31` cases go red; reverted — deferred (follow-up): minimal delivery for the course lessons
- [ ] 4.5 Deliberate break 2: UTC date instead of `todayInWarsaw`, and only the 00:30-Warsaw case goes red; reverted — deferred (follow-up): minimal delivery for the course lessons

### Phase 5: CSV formula neutralisation (test-first)

#### Automated

- [ ] 5.1 The `=` test was seen red before the change — deferred (follow-up): minimal delivery for the course lessons
- [ ] 5.2 `npx vitest run src/lib/services/summary-export.test.ts` passes — deferred (follow-up): minimal delivery for the course lessons
- [ ] 5.3 `npm test` and `npm run lint` pass — deferred (follow-up): minimal delivery for the course lessons

#### Manual

- [ ] 5.4 Deliberate break: `@` removed from the neutralised set, and only the `@SUM` case goes red; reverted — deferred (follow-up): minimal delivery for the course lessons

### Phase 6: Route-handler recipe and test-plan status

#### Automated

- [x] 6.1 `npx prettier --check context/foundation/test-plan.md` passes (break: §6.6 heading reverted to the TBD text → 6.2 grep printed 1 instead of 0; restored → 0. Recipe "prove it" step run on doses/delete.ts: console.error removed → only "dose_delete_failed and logs the code" red, 1 of 6; restored) — 7ff5f06
- [x] 6.2 `grep -c "TBD, see §4 Phase 4" context/foundation/test-plan.md` prints 0 — 7ff5f06

#### Manual

- [ ] 6.3 A reader can add a test for a new route from §6.6 alone — NEEDS HUMAN CHECK (decisions.md)
