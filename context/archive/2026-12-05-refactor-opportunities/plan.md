# Dashboard load step: loader with logged failures and no false empty states — Implementation Plan

## Overview

The dashboard reads six things in one `Promise.all` and keeps only `data`, so a failed read renders as "no
doses", "set your weight" or an empty plan, with nothing logged (`dashboard.astro:56-74`). This plan moves the
load step into a `src/lib/services/` loader, pins today's behaviour with a characterization test first, then logs
every failed read, and finally shows one alert and hides the empty states that a failure would fake. This is
candidate C1 from `research.md` ("Refactor opportunities (ranked)", position 1), chosen in planning.

## Current State Analysis

- `src/pages/dashboard.astro:56-74` runs six reads and destructures `{ data }` only (verified, research V1):
  - profile (`profiles`, `.eq("id", user.id).single()`);
  - `latestDoseQuery` (`doses`, `limit(1)`);
  - meals (`meals`);
  - `doseHistoryQuery` (`doses`, `limit(53)`);
  - `nauseaTodayQuery` (`nausea_days`, `eq day_date`);
  - `latestWeightQuery` (`weight_entries`, `limit(1)`).
- Each failure becomes a default with no log:
  - profile null keeps `weight` null and `dietaryExclusions` `[]` (`:76-81`);
  - `meals = mealsData ?? []` (`:87`);
  - `doseHistoryView(null)` gives an empty history (`:88`);
  - `isNauseaToday(null)` gives unticked (`:107`, comment `:106`);
  - a failed weight-log read falls back to the profile weight (`:82-85`).
- `:91-105` is an inline copy of `loadNauseaCounts` (`services/nausea.ts:83-103`). The behaviour is identical:
  oldest history dose, `NAUSEA_QUERY_MAX_ROWS` cut-off, same log label, `null` on failure.
- The template derives from those values:
  - `showWeightPrompt = weight === null` (`:113`);
  - `showPlan = dose !== null && weight !== null` (`:114`);
  - meal list or its empty text (about `:351`);
  - `DoseHistory` with its empty copy (`:402`, `DoseHistory.astro:31-33`);
  - the alerts block (`:162-171`).
- Page frontmatter does not run under Vitest (test-plan §6.6). No test sees a dashboard read failure today. The E2E
  specs `first-session`, `dose-edit-delete` and `weight-protein` pin the happy-path render (CI `smoke` job).
- The route-harness stub keys results by `table:operation` (`src/test/route-harness.ts:33-35,96-99`). Two reads of
  the same table (`doses` twice, `nausea_days` twice) cannot be failed separately today.

## Desired End State

`dashboard.astro` calls one loader, `loadDashboard`, and renders from its result. When any of the six reads fails:

- the failure is logged with its code;
- one alert says part of the data could not be loaded;
- no section shows a "nothing here" state that the failure produced. There are two exceptions, the fallbacks for
  nausea today and the weight log (table below). They stay as they are, and the alert signals them. The weight
  fallback is a recorded decision. The nausea fallback is decided in this plan: an unticked toggle and the regular
  plan variant, with the alert above.

When every read succeeds, the page renders exactly as today. A unit test for each of the six failures proves all
three points.

### Visibility rule after a failed read (the decision this plan implements)

| Failed read   | Effect besides log + alert                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| profile       | weight prompt hidden; plan hidden, because without the profile the dietary exclusions are unknown (R5)           |
| latest dose   | cycle card and plan hidden (as today, `dose` null); the dose form stays                                          |
| meals         | the meal list and its "no meals" text hidden; the protein target stays                                           |
| history       | `DoseHistory` not rendered (no empty-history text)                                                               |
| nausea today  | fallback kept, decided in this plan: checkbox unticked, plan unchanged (as today, `dashboard.astro:106` comment) |
| latest weight | recorded fallback kept: profile weight used (`protein-target-from-log/decisions.md:31`)                          |

### Key Discoveries:

- In-repo failure patterns to follow:
  - `summary.astro:34-43` (flags + `logLookup`);
  - `timeline.astro:16,28-31` (one flag);
  - `fetchAllRows`' `{ rows, error }` result (`summary-export.ts:62-79`).
- Failure copy lives in `src/lib/errors.ts` as `as const` objects pinned in `errors.test.ts` (`SUMMARY_COPY.*Failed`
  `:123-129`, `TIMELINE_COPY.failed` `:260`, pinned at `errors.test.ts:402`).
- `dashboard-hierarchy.repo.test.ts` reads `dashboard.astro` and pins section order (`:42,52,59,67,79`). New
  conditionals must keep that order and must not move the notices it checks.
- Lesson `lessons.md:68-73`: destructure and log `error` for every lookup whose null changes behaviour. For a
  fallback that feeds a clinical figure, state that the fallback is deliberate.
- The dependency-cruiser rule `services-take-client-as-argument`: services take the client as a parameter and import
  the Supabase client only as a type.

## What We're NOT Doing

- C2: splitting the dashboard template into components or a view-model, beyond the visibility helper needed here.
- C7 (generated types), C5 (formatters), C3, C4, C6, C8. They stay in `research.md`.
- Per-section failure messages (decided: one alert).
- Changing the recorded fallbacks for nausea today and the weight log.
- Making `loadNauseaCounts` tell failure apart from "no data". It still returns `null` for both and logs its own
  failure, and it does not feed the alert.
- Load-failure states on `/weight` and `/profile` (the rest of `page-load-error-states`).
- Retry buttons, a client-side refetch or new monitoring.
- Any change to API routes, migrations or RLS.

## Implementation Approach

Prerequisite: commit the dependency-cruiser setup (`.dependency-cruiser.cjs` plus the `deps:*` scripts and
devDependency in `package.json`, uncommitted today) before phase 1, as its own commit, so `npm run deps:check` exists
in the implementation worktree.

Guard first, change behaviour last, one revertible commit per phase (Mikado order, leaves first):

1. Make the test tool able to fail one read of a table.
2. Move the code verbatim and pin today's behaviour.
3. Add logs, which change no UI.
4. Add the failure flags and the visibility helper, tested but not used by the page (switched off).
5. Switch them on in the page: the alert and the visibility rule.

Existing E2E is the safety net for the move in phase 2. The new unit tests are the oracle for phases 3–5. Every new
test must be seen red once by breaking exactly what it protects (CLAUDE.md "How we test").

## Critical Implementation Details

- **Profile default in the stub.** The stub answers a `select` with `data: []` by default
  (`route-harness.ts:39-41`). The page treats the profile `.single()` result as an object, so a `[]` would read as a
  truthy row with no weight. Every loader test must set realistic rows with `stub.rows(...)` for the reads it does
  not fail. Otherwise the characterization pins stub artefacts instead of page behaviour.
- **Telling same-table reads apart.** The two `doses` reads differ by `limit(1)` vs `limit(DOSE_HISTORY_LIMIT + 1)`.
  The two `nausea_days` reads differ by `eq("day_date", …)` vs `gte("day_date", …)`. The per-call matcher in phase
  1 must key on those recorded filters, not on call order: `Promise.all` order is an implementation detail.

## Phase 1: Harness can fail one read of a table

### Overview

Extend the test-only stub so a test can give a result to one specific call of a table and operation, chosen by its
recorded filters. Production code does not change.

### Changes Required:

#### 1. Route harness

**File**: `src/test/route-harness.ts`

**Intent**: Let a test fail or fill exactly one of two reads on the same table (e.g. the latest dose but not the
history). The C1 characterization needs that, and the existing `fail`/`rows` keep working unchanged.

**Contract**: An optional matcher on `stub.fail` / `stub.rows`, or a sibling method. It is given the call's
recorded `filters` (`StubCall.filters`) and selects the result. A call with no matching rule falls back to the
existing `table:operation` result, then to the default. `stub.reset()` clears the matchers. The header comment and
test-plan §6.6 mention the new option.

The stub has no `gte` today (`route-harness.ts:78-102`), but `nauseaSinceQuery` calls `.gte(...).order(...)`
(`services/nausea.ts:29`), so `loadNauseaCounts` would throw a `TypeError` under the stub. Add `gte(...)`, recording
its filter like `eq`, so the loader runs and the matcher can see the filter.

#### 2. Harness self-test

**File**: `src/test/route-harness.test.ts` (new; the name follows the colocated `*.test.ts` convention)

**Intent**: Prove the matcher on two reads of one table. A failure matched on `limit(1)` reaches only that chain; an
unmatched chain still gets the table-level result. The same holds for `nausea_days`: a failure matched on `gte`
reaches only that chain, not the `eq` read. Prove it red by making the matcher ignore filters.

**Contract**: Uses only `stub.client.from(...)` chains; imports no page or route.

### Success Criteria:

#### Automated Verification:

- Harness self-test passes: `npx vitest run src/test/route-harness.test.ts`
- Existing route tests unchanged and green: `npx vitest run src/test/routes`
- Full unit suite, lint and type check pass: `npm test && npm run lint && npx astro check`

#### Manual Verification:

- The new test went red once when the matcher ignored filters, then green after the revert (noted in the commit
  body)

**Implementation Note**: After automated verification passes, pause for the human to confirm the manual row
before phase 2.

---

## Phase 2: Move the load step verbatim and pin today's behaviour

### Overview

Create `loadDashboard` in `src/lib/services/` holding the six reads and the nausea-count step, with behaviour
identical to today. Switch the page to it and add the characterization test. No user-visible change.

### Changes Required:

#### 1. Loader

**File**: `src/lib/services/dashboard.ts` (new)

**Intent**: Own the dashboard's load step so it can be tested under Vitest. Reuse the query builders and
`loadNauseaCounts` instead of the inline copy.

**Contract**:

- Signature: `loadDashboard(supabase: SupabaseClient, userId: string, todayIso: string)`. It returns the values the
  page uses today: `weight`, `weightEntryDate`, `dietaryExclusions`, `doctorAdvisedDifferentProtein`, `dose`,
  `meals`, `doseHistory`, `historyTruncated`, `nausea`, `nauseaCounts`.
- The client type alias follows the services pattern (`NonNullable<ReturnType<typeof createClient>>`, as in
  `services/doses.ts:7`).
- Moved with the code: the `ProfileRow` interface, and the comments at `:82` and `:89-90`, `:106` that record the
  fallbacks.
- The loader does not read `Astro` and does not import pages.

#### 2. Page

**File**: `src/pages/dashboard.astro`

**Intent**: Replace `:55-108` with one `loadDashboard` call (inside the existing `supabase && user` guard). The
template and derivation stay as they are.

**Contract**: The variable names consumed by the template and by `:110-149` stay unchanged. The removed imports are
exactly those only the moved block used.

#### 3. Characterization test

**File**: `src/lib/services/dashboard.test.ts` (new)

**Intent**: Pin today's result for the happy path and for each single failed read. The oracle is the current code
and its recorded fallback comments, not a new requirement.

**Contract**: Uses the phase 1 matcher. One case per read:

- profile fails → `weight` null, `dietaryExclusions` `[]`;
- latest dose fails → `dose` null;
- meals fail → `meals` `[]`;
- history fails → `doseHistory` `[]` and `nauseaCounts` null;
- nausea today fails → `nausea` false;
- weight log fails → profile weight used.

### Success Criteria:

#### Automated Verification:

- Characterization test passes: `npx vitest run src/lib/services/dashboard.test.ts`
- Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build`
- Layer rules hold for the new module: `npm run deps:check`. This needs the dependency-cruiser setup
  (`.dependency-cruiser.cjs` and the `deps:*` scripts in `package.json`), which is uncommitted today. Commit it
  before phase 1 (see Implementation Approach). If it is still not committed, skip this row with a note in the
  commit body.
- E2E happy paths stay green against local Supabase from a worktree: `npm run test:e2e` (first-session,
  dose-edit-delete, weight-protein)

#### Manual Verification:

- Each characterization case went red once when its fallback was changed in the loader (e.g. `meals ?? []` →
  `meals ?? [placeholder]`), then green after the revert
- The dashboard renders the same as before for a seeded local user (dose card, plan, history, nausea toggle)

**Implementation Note**: After automated verification passes, pause for the human to confirm the manual rows
before phase 3.

---

## Phase 3: Log every failed read

### Overview

Destructure `error` from each of the six reads and log its code and message, following the lesson. The UI does not
change. The nausea-count step already logs inside `loadNauseaCounts`.

### Changes Required:

#### 1. Loader logging

**File**: `src/lib/services/dashboard.ts`

**Intent**: A failed read leaves a trace in Workers Logs with its database code. Raw errors stay out of the page.

**Contract**: One `console.error("dashboard <read> lookup failed", { code, message })` per failed read, in the
existing log shape (`summary.astro:40-43`, with the eslint `no-console` comment used there). Returned values stay
identical to phase 2.

#### 2. Logging assertions

**File**: `src/lib/services/dashboard.test.ts`

**Intent**: Each phase 2 failure case also asserts the forced code was logged, using `expectLoggedCode`. The
happy-path case asserts nothing was logged.

**Contract**: The phase 2 assertions on returned values stay untouched. Any change to them means behaviour changed.

### Success Criteria:

#### Automated Verification:

- Loader tests pass, including the log assertions: `npx vitest run src/lib/services/dashboard.test.ts`
- Full unit suite, lint and type check pass: `npm test && npm run lint && npx astro check`

#### Manual Verification:

- Removing one `console.error` line turns exactly that read's test red; restored afterwards

**Implementation Note**: After automated verification passes, pause for the human to confirm the manual row
before phase 4.

---

## Phase 4: Failure flags and visibility helper, not yet used by the page

### Overview

The loader reports which reads failed, and a pure helper turns that into section visibility per the table under
Desired End State. Both land tested but switched off: the page does not read `failed` or call the helper yet, so
nothing a user sees changes. Phase 5 switches it on.

### Changes Required:

#### 1. Failure flags and visibility helper

**File**: `src/lib/services/dashboard.ts`

**Intent**: Expose the failures and decide visibility in tested code, because the template cannot be tested under
Vitest.

**Contract**:

- `loadDashboard` also returns `failed: { profile, dose, meals, history, nausea, weight }` (booleans).
- A pure function (e.g. `dashboardVisibility(loaded)`) returns:
  - `showLoadFailedAlert`: any flag set;
  - `showWeightPrompt`: `weight === null && !failed.profile`;
  - `showPlan`: `dose !== null && weight !== null && !failed.profile`;
  - `showMealList`: `!failed.meals`;
  - `showHistory`: `!failed.history`.
- Nausea and weight keep their recorded fallbacks. Their flags only feed the alert.

#### 2. Tests

**File**: `src/lib/services/dashboard.test.ts`

**Intent**: One case per row of the visibility table: the flag set, the helper output, and the alert on. Plus a
happy-path case where every `show*` matches today's rule and the alert is off.

**Contract**: The phase 2 value assertions stay. Phase 4 adds assertions only on `failed` and the helper.

### Success Criteria:

#### Automated Verification:

- Loader and visibility tests pass: `npx vitest run src/lib/services/dashboard.test.ts`
- The page is untouched since phase 3: `git diff --quiet HEAD -- src/pages/dashboard.astro`
- Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build`

#### Manual Verification:

- Each phase 4 test went red once when its rule in the helper was inverted, then green after the revert

**Implementation Note**: After automated verification passes, pause for the human to confirm the manual row
before phase 5.

---

## Phase 5: Switch on the alert and the visibility rule on the page

### Overview

The page shows one alert and takes its visibility from the phase 4 helper, so the states a failure would fake
disappear. This is the only phase that changes what a user sees; reverting its commit switches the behaviour off
and leaves the tested helper in place. Close the R6/D3 records.

### Changes Required:

#### 1. Copy

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: One Polish sentence for the alert, in the catalogue, pinned like the other page copy.

**Contract**: New `as const` object (e.g. `DASHBOARD_COPY = { loadFailed: "Nie udało się wczytać części danych.
Odśwież stronę." }`), with a `toEqual` pin in `errors.test.ts` as for `TIMELINE_COPY` (`:402`).

#### 2. Page

**File**: `src/pages/dashboard.astro`

**Intent**: Render the alert in the existing alerts block (`:162-171`, same `Alert` pattern as the error alert). Drive
the weight prompt, plan, meal list and history from the visibility helper. The section order stays as
`dashboard-hierarchy.repo.test.ts` pins it.

**Contract**: The only colours used are tokens (`color-scan.repo.test.ts`). The meal list's empty text renders only
when `showMealList` holds. `DoseHistory` renders only when `showHistory` holds.

`dashboard-hierarchy.repo.test.ts:42-63` searches the template source for literal text, so three things must stay:

- the local variables `showWeightPrompt` and `showPlan`, now assigned from the helper, so the expression
  `{showWeightPrompt` stays;
- the markers `data-dose-row`, `data-cycle`, `data-plan`, `data-nausea-form` and `<DoseHistory`, unchanged and in
  the same order;
- the `</Card>` that closes the plan, after `proteinTarget?.kind === "withheld"`.

#### 3. Records

**File**: `context/foundation/test-plan.md`, `context/audits/observability/2026-11-03_dose-log.md`

**Intent**: Record that the dashboard part of R6 / `page-load-error-states` is covered and audit D3 is fixed. Point
§6.6 "Pages" at `services/dashboard.ts` as the reference loader.

**Contract**:

- §1 R6 status names what is still open (`/weight`, `/profile` load failures).
- §6.6 gains one reference line.
- The audit gets a dated note under its "Changes since last audit" heading; no other section changes.

### Success Criteria:

#### Automated Verification:

- Loader and visibility tests still pass: `npx vitest run src/lib/services/dashboard.test.ts`
- Copy pin and repo-scan contracts pass: `npx vitest run src/lib/errors.test.ts src/lib/dashboard-hierarchy.repo.test.ts src/lib/color-scan.repo.test.ts src/lib/copy-scan.repo.test.ts`
- Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build`
- E2E happy paths stay green from a worktree with local Supabase: `npm run test:e2e`

#### Manual Verification:

- With local Supabase, run `revoke select on public.meals from authenticated`. The read then returns error `42501`.
  Do not use an RLS policy change: a SELECT policy such as `using (false)` filters rows without an error, so the
  page would show today's empty states and no alert. The dashboard then shows the alert, hides the meal list and
  its empty text, and keeps the protein target. Restore with `grant select on public.meals to authenticated` or
  `npx supabase db reset`; the page then renders as before.
- The same check for `doses` (`revoke select on public.doses from authenticated`, then restore): the alert shows, no cycle card, no plan, no empty history, and the dose form is still
  there.

**Implementation Note**: After automated verification passes, pause for the human to confirm the manual rows.

---

## Testing Strategy

### Unit Tests:

- Harness matcher: one chain matched by filters, an unmatched chain falls back (phase 1).
- Loader characterization: happy path plus six single-read failures pinning today's values (phase 2).
- Logging: the forced code is logged per failure, nothing is logged on the happy path (phase 3).
- Flags and visibility: one case per row of the visibility table, plus the happy path (phase 4).
- Edge case to cover in phase 4: profile fails while the weight log succeeds. Today this shows the plan without
  dietary exclusions. After the change the plan is hidden and the alert shows.

### Integration Tests:

- Existing Playwright specs `first-session`, `dose-edit-delete`, `weight-protein` guard the happy-path render across
  the move (phases 2 and 5). There is no new E2E spec: a read failure cannot be forced from the browser without
  breaking the shared local database mid-run.

### Manual Testing Steps:

1. In a worktree with local `.dev.vars`: `npm run build && npm run preview`. Sign in with a seeded user that has a
   weight, a dose and meals.
2. Run `revoke select on public.meals from authenticated`, for example through
   `docker exec supabase_db_<project> psql -U postgres -c "…"`. Reload `/dashboard`: the alert shows and the meal
   list is hidden. Restore with `grant select on public.meals to authenticated` or `npx supabase db reset`. An RLS
   policy change is not enough, because it filters rows without an error.
3. Repeat for `doses` and `profiles`. Expect the rows from the visibility table.

## Performance Considerations

None: the same six queries run in one `Promise.all`, and `loadNauseaCounts` runs the same single follow-up read as
the inline copy.

## Migration Notes

None. No schema, data or API change. Rollback is a revert of the phase commit.

## References

- Research and ranking: `context/changes/refactor-opportunities/research.md` (C1; verification V1–V4, V15)
- Source debt report: `context/changes/post-flow-analysis/research.md` (Technical debt item 1)
- Pattern: `src/pages/summary.astro:34-78`, `src/pages/timeline.astro:16,28-60`, `src/lib/services/nausea.ts:83-103`
- Prior deferral: `context/archive/2026-11-03-route-error-paths/decisions.md:5-9`; audit
  `context/audits/observability/2026-11-03_dose-log.md` D3
- Deliberate fallbacks: `context/archive/2026-10-12-protein-target-from-log/decisions.md:31`, `dashboard.astro:82,106`
- Rule: `context/foundation/lessons.md:68-73`; test recipe: `context/foundation/test-plan.md` §6.6

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Harness can fail one read of a table

#### Automated

- [x] 1.1 Harness self-test passes: `npx vitest run src/test/route-harness.test.ts` — 86f61b0
- [x] 1.2 Existing route tests unchanged and green: `npx vitest run src/test/routes` — 86f61b0
- [x] 1.3 Full unit suite, lint and type check pass: `npm test && npm run lint && npx astro check` — 86f61b0

#### Manual

- [x] 1.4 The new test went red once when the matcher ignored filters, then green after the revert — 86f61b0

### Phase 2: Move the load step verbatim and pin today's behaviour

#### Automated

- [x] 2.1 Characterization test passes: `npx vitest run src/lib/services/dashboard.test.ts` — 80a5306
- [x] 2.2 Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build` — 80a5306
- [x] 2.3 Layer rules hold for the new module: `npm run deps:check` — 80a5306
- [x] 2.4 E2E happy paths stay green against local Supabase from a worktree: `npm run test:e2e` — 80a5306

#### Manual

- [x] 2.5 Each characterization case went red once when its fallback was changed, then green after the revert — 80a5306
- [x] 2.6 The dashboard renders the same as before for a seeded local user — 80a5306

### Phase 3: Log every failed read

#### Automated

- [x] 3.1 Loader tests pass, including the log assertions: `npx vitest run src/lib/services/dashboard.test.ts` — 9c85462
- [x] 3.2 Full unit suite, lint and type check pass: `npm test && npm run lint && npx astro check` — 9c85462

#### Manual

- [x] 3.3 Removing one `console.error` line turns exactly that read's test red; restored afterwards — 9c85462

### Phase 4: Failure flags and visibility helper, not yet used by the page

#### Automated

- [x] 4.1 Loader and visibility tests pass: `npx vitest run src/lib/services/dashboard.test.ts` — 096a51c
- [x] 4.2 The page is untouched since phase 3: `git diff --quiet HEAD -- src/pages/dashboard.astro` — 096a51c
- [x] 4.3 Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build` — 096a51c

#### Manual

- [x] 4.4 Each phase 4 test went red once when its rule in the helper was inverted, then green after the revert — 096a51c

### Phase 5: Switch on the alert and the visibility rule on the page

#### Automated

- [x] 5.1 Loader and visibility tests still pass: `npx vitest run src/lib/services/dashboard.test.ts` — 90a091a
- [x] 5.2 Copy pin and repo-scan contracts pass — 90a091a
- [x] 5.3 Full unit suite, lint, type check and build pass: `npm test && npm run lint && npx astro check && npm run build` — 90a091a
- [x] 5.4 E2E happy paths stay green from a worktree with local Supabase: `npm run test:e2e` — 90a091a

#### Manual

- [x] 5.5 With `meals` select denied locally, the dashboard shows the alert, hides the meal list and keeps the protein target — 90a091a
- [x] 5.6 With `doses` select denied locally, the alert shows, no cycle card, no plan, no empty history, the dose form remains — 90a091a
