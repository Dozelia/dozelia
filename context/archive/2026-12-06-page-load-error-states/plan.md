# Load failures on /weight and /profile Implementation Plan

## Overview

When the Supabase read behind `/weight` or `/profile` fails, both pages render exactly what they render for "no
data", so the user believes their history or profile is empty. On `/profile` the empty form can then be saved and
overwrite stored dietary exclusions and the doctor-advised flag. This plan moves each page's load step into a
testable loader (the `loadDashboard` pattern), shows one destructive alert with the shared load-failed text, and
hides the sections that would otherwise show a fake empty state.

## Current State Analysis

- `src/pages/weight.astro:15-26` reads `weightHistoryQuery`, logs an error, then renders `weightHistoryView(null)`:
  `WeightHistory` shows `WEIGHT_LOG_COPY.empty`, `WeightTrendChart` shows `WEIGHT_CHART_COPY.tooFew`.
- `src/pages/profile.astro:24-46` reads `profiles … .single()`, logs any error except `PGRST116`, and keeps the
  four empty defaults (`null`, `null`, `[]`, `false`) for `ProfileForm`.
- `src/pages/api/profile.ts:50-58` updates all four profile fields at once, so saving the empty form after a failed
  read overwrites `dietary_exclusions` (input to the meal filter, R5) and `doctor_advised_different_protein`.
- Frontmatter does not run under Vitest (test-plan §6.6 "Pages"); `src/lib/services/dashboard.ts` is the reference
  loader, `src/lib/services/dashboard.test.ts` the reference test on the `src/test/route-harness.ts` stub.

## Desired End State

- A failed weight-history read: `/weight` shows one destructive alert with the shared load-failed text, no weight
  history list and no trend chart; the weight log form stays.
- A failed profile read (any code other than `PGRST116`): `/profile` shows the same alert instead of `ProfileForm`;
  the danger zone with `DeleteAccountForm` stays. `PGRST116` keeps today's empty form without an alert.
- Each failure is still logged with its database code and message; the raw error never reaches the page.
- Loader tests prove each branch and fail when the `failed` flag or the logging is removed.

### Key Discoveries:

- `src/lib/services/dashboard.ts:27` — contract: a `failed` flag is true exactly when the read returned an error,
  never for an empty result.
- `src/lib/services/dashboard.ts:48-53` — logging shape: `console.error("<what> lookup failed", { code, message })`
  with the `eslint-disable-next-line no-console` reason comment.
- `src/lib/errors.ts:270-273` — `DASHBOARD_COPY.loadFailed`, pinned in `src/lib/errors.test.ts:403-404`.
- `src/pages/dashboard.astro:130-134` — alert markup to copy (`variant="destructive" role={undefined}`,
  `AlertDescription className="text-card-foreground"`), which passes `color-scan.repo.test.ts`.
- `src/test/route-harness.ts:124-129` — `single()`/`maybeSingle()` are pass-throughs, so `PGRST116` is simulated
  with `stub.fail("profiles", "select", { code: "PGRST116", message })`.
- `src/lib/profile-taper.repo.test.ts:43-57` — pins on `profile.astro` (no back link, shared `<main>` rhythm) that
  must stay green.

## What We're NOT Doing

- No change to `POST /api/profile` or any other API route (the save stays a four-field update).
- No change to the dashboard's `PGRST116` handling (it keeps treating any profile error as a failure).
- No page-specific alert texts; no change to `ProfileForm.tsx` or `DeleteAccountForm.tsx`.
- No new E2E spec: forcing a Supabase read failure in Playwright has no helper; the loader layer covers it (§6.6).
- No change to the behaviour when Supabase is unconfigured or the user is missing (pages keep their defaults, no alert).
- No edits to existing assertions in `errors.test.ts`, `dashboard.test.ts` or the repo-scan tests.

## Implementation Approach

One loader per page in `src/lib/services/`, taking the client (and the user id for the profile), returning the data
the page needs plus a single `failed: boolean`. The pages call the loader inside their existing
`if (supabase && user)` block and branch on `failed`. The shared text becomes one constant that the dashboard copy
reuses, so the existing pin stays valid unchanged.

## Phase 1: Shared load-failed text and /weight

### Overview

Introduce the shared text, add the weight-history loader with tests, and switch `/weight` to it.

### Changes Required:

#### 1. Shared load-failed text

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: One user-facing text for "a read behind this page failed", used by the dashboard, `/weight` and `/profile`.

**Contract**: New exported `LOAD_FAILED_MESSAGE = "Nie udało się wczytać części danych. Odśwież stronę."`;
`DASHBOARD_COPY.loadFailed` references it (value unchanged, existing pin untouched). Add one new test in
`errors.test.ts` pinning `LOAD_FAILED_MESSAGE` to that exact string.

#### 2. Weight history loader

**File**: `src/lib/services/weight-page.ts` (new), `src/lib/services/weight-page.test.ts` (new)

**Intent**: Move the `/weight` load step out of frontmatter so its failure branch is testable.

**Contract**: `loadWeightHistory(supabase): Promise<{ entries: WeightHistoryRow[]; truncated: boolean; failed: boolean }>`
built from `weightHistoryQuery` + `weightHistoryView`. On error it logs
`console.error("weight history lookup failed", { code, message })` and returns `failed: true` with empty entries;
an empty successful result returns `failed: false`. Supabase client type as in `dashboard.ts:7`.
Tests (route harness, `stub.reset()` + `vi.restoreAllMocks()` in `beforeEach`): rows present → entries, `failed:
false`; zero rows → `failed: false`, no `console.error`; forced error → `failed: true` and `expectLoggedCode`.

#### 3. /weight page

**File**: `src/pages/weight.astro`

**Intent**: Show the alert instead of the fake empty history and chart.

**Contract**: Call `loadWeightHistory` inside the existing `if (supabase && user)`; remove the inline query and log.
When `failed`, render one destructive `Alert` with `LOAD_FAILED_MESSAGE` (markup as `dashboard.astro:130-134`)
after the success/error alerts, and do not render `WeightTrendChart` or `WeightHistory`; `WeightLogForm` always
renders.

### Success Criteria:

#### Automated Verification:

- Loader and copy tests pass: `npx vitest run src/lib/services/weight-page.test.ts src/lib/errors.test.ts`
- Full unit suite passes: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- `weight.astro` no longer queries Supabase directly: `! grep -n "weightHistoryQuery" src/pages/weight.astro`

#### Manual Verification:

- In a worktree with local Supabase, `/weight` with entries looks unchanged; after temporarily breaking the query
  (e.g. a wrong column in `weightHistoryQuery`, reverted afterwards) the page shows the alert, no history, no chart, and
  the form still saves a weight.

---

## Phase 2: /profile

### Overview

Add the profile loader with tests and switch `/profile` to it, hiding the form after a failed read.

### Changes Required:

#### 1. Profile loader

**File**: `src/lib/services/profile-page.ts` (new), `src/lib/services/profile-page.test.ts` (new)

**Intent**: Move the `/profile` load step out of frontmatter, keeping `PGRST116` as the expected "no row" case.

**Contract**: `loadProfile(supabase, userId): Promise<{ weight: number | null; goalWeight: number | null;
dietaryExclusions: string[]; doctorAdvisedDifferentProtein: boolean; failed: boolean }>` with the same select and
`.eq("id", userId).single()` as today. `PGRST116` → defaults, `failed: false`, nothing logged. Any other error →
defaults, `failed: true`, `console.error("profile lookup failed", { code, message })`. A row → its four values.
Tests: row → values and `failed: false`; `PGRST116` → defaults, `failed: false`, no `console.error`; another code
(e.g. `"XX000"`) → `failed: true` and `expectLoggedCode`; the read filters on the given user id (assert the
recorded `eq("id", TEST_USER_ID)` filter, as `dashboard.test.ts` does with matchers).

#### 2. /profile page

**File**: `src/pages/profile.astro`

**Intent**: Never offer the empty form after a failed read, so saving cannot overwrite stored exclusions.

**Contract**: Call `loadProfile` inside the existing `if (supabase && user)`; remove the inline query, the local
`ProfileRow` interface and the PGRST116 comment (the loader owns it). When `failed`, render the destructive `Alert`
with `LOAD_FAILED_MESSAGE` in place of `ProfileForm`; the danger-zone `<section>` with `DeleteAccountForm` always
renders. Keep the `<main class="@container mx-auto flex w-full max-w-[720px] flex-col gap-5 …">` line unchanged.

### Success Criteria:

#### Automated Verification:

- Loader tests pass: `npx vitest run src/lib/services/profile-page.test.ts`
- Repo-scan pins on the page still pass: `npx vitest run src/lib/profile-taper.repo.test.ts src/lib/color-scan.repo.test.ts`
- Full unit suite passes: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- `profile.astro` no longer queries Supabase directly: `! grep -n 'from("profiles")' src/pages/profile.astro`

#### Manual Verification:

- In a worktree with local Supabase, `/profile` with a saved profile looks unchanged and saves; after temporarily
  breaking the profile select (reverted afterwards) the page shows the alert, no form, and the delete-account section.
- `npm run test:e2e` stays green from a worktree with a local `.dev.vars` (first-session and delete-guard cover /profile,
  weight-protein covers /weight).

---

## Phase 3: Test-plan sync

### Overview

Record the closed gap in the test strategy document.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: R6 no longer lists `/weight` and `/profile` load failures as open; §6.6 "Pages" names the new loaders as
references.

**Contract**: §1 R6 Status cell: move the `/weight` and `/profile` load failures from "Open" to covered, naming
`services/weight-page.ts` and `services/profile-page.ts` (`page-load-error-states`); keep "forced-failure tests for
the remaining routes" open. §4 phase 4 Status: drop `page-load-error-states` from "Deferred". §6.6 "Pages" bullet:
add the two loaders next to the `dashboard.ts` reference. No other sections change.

### Success Criteria:

#### Automated Verification:

- Prettier accepts the file: `npx prettier --check context/foundation/test-plan.md`
- R6 no longer lists the pages as open: `! grep -nE "Open:[^|]*/profile. load failures" context/foundation/test-plan.md`
- The loaders are referenced: `grep -c "weight-page.ts\|profile-page.ts" context/foundation/test-plan.md`

---

## Testing Strategy

### Unit Tests:

- Loader branches on the route-harness stub: data, empty, forced error (logged code), and for the profile `PGRST116`
  and the owner filter.
- Shared copy pinned in `errors.test.ts`.
- Deliberate break per new test file: drop the `failed: true` assignment or the `console.error` call in the loader and
  watch the matching test go red, then restore.

### Integration Tests:

- None new; existing E2E specs (`weight-protein`, `first-session`, `delete-guard`) cover the happy paths.

### Manual Testing Steps:

1. Local Supabase worktree, signed in: `/weight` and `/profile` unchanged with data.
2. Temporarily break each read, reload: alert visible, fake empty sections gone, form/delete section as specified.
3. Revert the break; run `npm run test:e2e`.

## References

- Research: `context/changes/page-load-error-states/research.md`
- Reference loader: `src/lib/services/dashboard.ts:48-124`; reference test: `src/lib/services/dashboard.test.ts`
- Test recipe: `context/foundation/test-plan.md` §6.6 "Pages"

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Shared load-failed text and /weight

#### Automated

- [x] 1.1 Loader and copy tests pass — 42fae8d
- [x] 1.2 Full unit suite passes — 42fae8d
- [x] 1.3 Lint passes — 42fae8d
- [x] 1.4 Astro type check passes — 42fae8d
- [x] 1.5 `weight.astro` no longer queries Supabase directly — 42fae8d

#### Manual

- [ ] 1.6 /weight unchanged with data; alert, no history and no chart after a forced read failure; form still saves

### Phase 2: /profile

#### Automated

- [x] 2.1 Loader tests pass — 7ad89be
- [x] 2.2 Repo-scan pins on the page still pass — 7ad89be
- [x] 2.3 Full unit suite passes — 7ad89be
- [x] 2.4 Lint passes — 7ad89be
- [x] 2.5 Astro type check passes — 7ad89be
- [x] 2.6 `profile.astro` no longer queries Supabase directly — 7ad89be

#### Manual

- [ ] 2.7 /profile unchanged with data; alert instead of the form and delete section kept after a forced read failure
- [ ] 2.8 `npm run test:e2e` stays green

### Phase 3: Test-plan sync

#### Automated

- [x] 3.1 Prettier accepts the file — e086125
- [x] 3.2 R6 no longer lists the pages as open — e086125
- [x] 3.3 The loaders are referenced — e086125
