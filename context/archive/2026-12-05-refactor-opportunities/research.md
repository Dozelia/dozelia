---
date: 2026-12-05T23:14:33+01:00
researcher: Claude (Opus 5.5) for lukaszgolojuch
git_commit: dfb2971
branch: master
repository: dozelia
topic: "Refactor opportunities in the debt recorded by post-flow-analysis: which to fix, in what target shape, in what order"
tags: [research, refactor, dashboard, api-routes, errors-registry, supabase-types, dose-log, verified]
status: complete
last_updated: 2026-12-05
last_updated_by: Claude (Opus 5.5)
verified_commit: dfb2971
last_updated_note: "Structural claims behind the ranking verified with ast-grep 0.51.3 at dfb2971 (source files unchanged in the working tree); every zero cross-checked with grep; corrections marked in place as 'X (report: Y)'; ranking and intentionality verdicts unchanged."
---

# Research: Refactor opportunities (dose write flow and its neighbours)

**Date**: 2026-12-05T23:14:33+01:00
**Researcher**: Claude (Opus 5.5) for lukaszgolojuch
**Git Commit**: `dfb2971` (working tree also holds the uncommitted dependency-cruiser setup, `context/map/` and the two
`context/changes/` folders; no source file cited below is modified)
**Branch**: master
**Repository**: dozelia

## Research Question

> Read `context/changes/post-flow-analysis/research.md` (technical debt and structural risks) and build on its
> findings without re-deriving them. List every problem it records, classify each as a CANDIDATE (its fix would
> change code structure) or not, then study every candidate through three read-only lenses: current shape,
> history and intentionality, migration feasibility. No code changes, no target architecture beyond naming a
> fitting target shape, stop where the real fix is a redesign of business concepts, write "unknown" where data is
> missing. End with a ranked "Refactor opportunities" section of the 2–3 strongest candidates and a list of
> rejected ones. The ranking is a proposal for a separate planning session, not a decision.

**Labels:** **[E]** evidence (line read or command run in this research or verified in the source report);
**[I]** inference; **[U]** unknown. "Source report" = `context/changes/post-flow-analysis/research.md`; its
item numbers (D1–D11 = its "Technical debt" items 1–11) are reused here.

## 1. Problem list and classification (for audit)

Every problem the source report records, whatever its label. **K** = candidate; **N** = not a candidate (kept as an
input to feasibility and cost); **B** = the real fix is a business rule, stopped here.

| #   | Problem (source report anchor)                                                                                                                             | Class                               | Why                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------- |
| P1  | Dashboard drops `error` on 6 reads, failure renders as empty state (D1, S8)                                                                                | **K → C1**                          | fix moves the load step into a loader with failure flags                          |
| P2  | `dashboard.astro` is the only real hotspot, 445 lines × 32 commits (Three lenses: hotspot)                                                                 | **K → C2**                          | fix splits the page                                                               |
| P3  | 10 POST routes repeat one skeleton (S4) with deviations: `profile.ts` no 0-row check, `delete.ts` fixed code, auth routes without zod (D9)                 | **K → C3** (skeleton); deviations N | a shared handler is structural; each deviation is a local fix                     |
| P4  | Auth on `/api/*` is per handler; `PROTECTED_ROUTES` lists pages only (D10)                                                                                 | **K → C4**                          | moves a responsibility into middleware                                            |
| P5  | `errors.ts:1` imports `formatDoseDate` from `services/doses`, so the 40-importer hub is reachable from the dose service (Blast radius; Pair vs hub)        | **K → C5**                          | dependency direction                                                              |
| P6  | Unknown success codes degrade silently; success codes are free strings (D6)                                                                                | **K → C6**                          | a type over the codes                                                             |
| P7  | Hand-written `types.ts`, no generated DB types; string-keyed seams form ↔ route ↔ zod ↔ columns, share SQL ↔ columns (D5, seams table)                     | **K → C7**                          | generated types change the type layer                                             |
| P8  | `latestDoseQuery` ↔ `doseHistoryQuery` share an ordering by comment only (connascence of algorithm)                                                        | **K → C8**                          | shared builder                                                                    |
| N1  | `DoseFieldsSchema` untested; the only `dose_date ≤ today` guard; no DB CHECK (D2)                                                                          | N (test gap, DB constraint)         | adding tests or a CHECK leaves the code shape as is                               |
| N2  | Misleading comment `services/doses.ts:9` (D3)                                                                                                              | N (doc)                             | one-line fix                                                                      |
| N3  | `update.ts` has no route-handler test; its error branch unproven (D4)                                                                                      | N (test gap)                        | input to C3                                                                       |
| N4  | No guard SQL drug CHECK ↔ `DRUGS`; no pgTAP `23514` for `doses` (D5)                                                                                       | N (guard)                           | `lessons.md:5-10` is the process rule                                             |
| N5  | Logs carry no identifiers; 0-row update not logged (D7; audit D4, D5)                                                                                      | N (observability)                   | input to C3 (one place to add fields)                                             |
| N6  | `doses_update_own` allows any own column, no column grant (D8)                                                                                             | N (DB permission)                   | migration, not code structure                                                     |
| N7  | Other untested branches: zod failure on all 3 dose routes, `service_unavailable`, `locals.user` null, `?error=` rendering, Wegovy literal pin (test table) | N (test gaps)                       | inputs to C1, C3, C4                                                              |
| N8  | Three auth routes lack `prerender = false` (D9, S3)                                                                                                        | N (config conformance)              | one line per file                                                                 |
| N9  | Open questions: Astro `checkOrigin` default, surviving Stryker mutants, production duplicates (Open Questions)                                             | N (unknowns)                        | carried over unchanged                                                            |
| B1  | No date floor for `dose_date` (D2: "no date floor exists")                                                                                                 | **B**                               | the earliest valid dose date is a product/clinical rule, not a structure question |
| B2  | Delete only from history; visibility for a user without a weight (D11)                                                                                     | **B**                               | where a user may act on a dose is a product decision                              |
| B3  | Generic `success=1` for create and profile (`dose-delete-any/decisions.md:18`)                                                                             | **B** (wording)                     | what the user is told is copy, decided on purpose                                 |

Eight candidates (C1–C8). Three items (B1–B3) stop here: their fix is a business or product decision and belongs to
a later domain analysis.

## Summary

- **Ranking (proposal):** 1. **C1** dashboard load step → services loader with failure flags; 2. **C7**
  generated database types, guard-first; 3. **C5** move the two formatters out of the services so `errors.ts`
  stops depending on them. The decisive inputs are user impact (C1 is the only candidate where a user sees a wrong
  state), history (C1 was deferred twice, never decided; C8 is a recorded decision; C4's contract is pinned by
  plans and tests), and cost (C5 is one commit with a re-export).
- **Guard, not rebuild** applies to C8 (ordering duplicated by design, `dose-history-view/decisions.md:9`) and to C3
  (the skeleton is a copied Transaction Script per route; the risk is in its untested branches, which tests fix
  without a new abstraction).
- **Rejected or deferred:** C2 (most of its size is template; revisit after C1), C3 (tests instead of a
  helper), C4 (changes the response contract), C6 (all literals already resolve; folds into C3 tests), C8
  (deliberate; a test pins it).
- **No ADRs exist** (no `docs/`); intentionality comes from `context/archive/*/{plan,decisions}.md`, commit history
  and PR #33. Verdicts with no written record are marked unknown.

## 2. Candidates: shape, intent, feasibility

### C1. Dashboard read failures are dropped

**Current shape**

- [E] `dashboard.astro:56-74`: one `Promise.all` over six queries, destructured as `{ data }` only at `:57-62`.
- [E] Each failure turns into a default with no log:
  - profile null keeps `weight = null` (`:76-81`);
  - `meals = mealsData ?? []` (`:87`);
  - `doseHistoryView(null)` gives an empty history (`:88`);
  - `isNauseaToday(nauseaData)` (`:107`).
- [E] Two comments state the fallbacks as intended behaviour:
  - `:82` "A failed lookup (table not migrated yet) is null: the profile weight is used";
  - `:106` "A failed or empty lookup means 'not saved'".
- [E] The later lookup `:91-105` does log (`:93-96`). It is an inline copy of `loadNauseaCounts`
  (`services/nausea.ts:83-103`), which `summary.astro:76` calls and the dashboard does not.
- [E] The failure-flag pattern already exists in pages:
  - `summary.astro:34-43` (`dosesFailed`, `weightsFailed`, `nauseaFailed`, `sharesFailed` + a `logLookup` helper),
    with copy rendered at `summary.astro:174,242-244`;
  - `timeline.astro:16,28-31,41-60` (one shared `failed` flag, and its own `logLookup` helper at `:28` (report: only
    in `summary.astro`)).
- [E] No `src/lib/services` function takes a client and returns data plus a failure flag. `loadNauseaCounts` returns
  `null` for both failure and "no data". The nearest shape is `fetchAllRows` (`summary-export.ts:62-79`), which returns
  a discriminated `{ rows, error }` result, but it takes a page callback, not the client (report: not mentioned).

**History and intent: verdict ACCIDENTAL (deferred, never chosen)**

- [E] Origin: `d25b457` (first-dose-to-mealplan p3) wrote the first `{ data }` reads. `0f693cf` (impl-review F6) only
  merged them into one `Promise.all`.
- [E] Each later read was accepted "like the other reads on this page":
  - `dose-history-view/plan.md:116`;
  - `dose-history-view/decisions.md:21` ("Accept risk — same as existing page reads").
- [E] Only the weight _fallback_ was called deliberate: `protein-target-from-log/decisions.md:31` ("the plan's
  fail-soft fallback is deliberate"). Dropping the log was not.
- [E] The same class was fixed in a route (`dose-edit/decisions.md:33`, "Fix now"), and the rule is
  `lessons.md:68-73`.
- [E] Deferred twice:
  - `route-error-paths/plan.md:46-51` names `page-load-error-states`;
  - `route-error-paths/decisions.md:5-9` deferred it to keep that delivery minimal ("Nothing is decided for them
    beyond the plan's recorded defaults"). The audit `2026-11-03_dose-log.md` D3 says the fix "needs a loader
    extraction and new copy".
- [I] Keep the fallbacks (they are recorded choices). Add the missing log and failure state (the open work).

**Feasibility**

- (a) Existing abstractions to build on: `loadNauseaCounts`, the `summary.astro` flag pattern, the `*View`
  normalisers that accept `null`, and the services query builders.
  - Strategy: extract-function into a services loader (as test-plan §6.6 recommends). This is not Branch by
    Abstraction: one caller.
  - About 3 commits: (1) loader with unit tests; (2) page switches to it; (3) failure copy and UI.
  - A smaller guard-only variant is to destructure `error` and log in place. It costs 1 commit but stays untestable
    under Vitest, because page frontmatter does not run there (§6.6).
- (b) Blast radius:
  - `dashboard.astro`;
  - a new `src/lib/services/` loader and its test;
  - new copy in `errors.ts` (pinned by `errors.test.ts`).
  - `dashboard-hierarchy.repo.test.ts` reads `dashboard.astro` but pins template order (`:42,52,59` plus two `it.each` at `:67,79` (report: `:42,52,59`)), not frontmatter,
    so the extraction does not touch it [E]. Co-change: `dashboard.astro` appears in 50% of dose commits (source
    report), so expect conflicts with parallel dashboard work [I].
- (c) Guards today:
  - no test sees a dashboard read failure;
  - E2E `first-session`, `dose-edit-delete` and `weight-protein` pin the happy-path render (CI `smoke` job);
  - smoke reads `/dashboard` HTML on success only.
  - After extraction, a route-harness unit test of the loader runs in the CI `ci` job [E: `.github/workflows/ci.yml`].
- (d) First prerequisite: **a characterization test of the extracted loader that pins today's fallbacks.** It forces
  each of the 6 reads to fail with `stub.fail(table, "select", …)` and asserts today's result:
  - profile weight used when the weight read fails;
  - empty meals;
  - empty history;
  - nausea unticked.

  The test must exist before the failure flags change any behaviour. Writing it requires moving the code verbatim
  first, so the first commit is "move, no behaviour change, plus characterization test". E2E is the safety net for
  that move.

- (e) Cost: M (6 reads plus a new UI state). The guard-only variant is S.

### C2. `dashboard.astro` hotspot

**Current shape**

- [E] The frontmatter runs to about line 150:
  - imports `:2-31`;
  - local `ProfileRow` interface (report: type) `:36-41`, which duplicates `Profile` in `types.ts`; `profile.astro:17`
    declares a second `ProfileRow` interface;
  - load `:55-108`;
  - message lookup `:110-111`;
  - derivation wiring `:113-130`;
  - local `formatDate` `:132-139`;
  - style constants `:141-148`.
- [E] The template is about `:152-405`: alerts, dose and cycle card, weight prompt, plan card, nausea form,
  `DoseHistory`. A client script follows at `:420-445`.
- [E] The rules are already pure services (`doseCycleStatus`, `mealPhaseForCycleDay`, `proteinTargetForProfile`,
  `filterMeals`, imported at `:14-23`); the page only wires them.
- [I] C1 and C2 overlap but are two candidates. C1 shrinks the frontmatter; most of C2's size is template
  (about 250 lines).

**History and intent: verdict ACCIDENTAL (grew per slice; scope fences, not a design rule)**

- [E] Largest net additions:
  - `d25b457` +159 (first-dose-to-mealplan);
  - `c3301d2` +97 (dashboard-redesign);
  - `1054185` +34 (protein-rule-sourced);
  - `971a00b` +28 (drug-aware-cycle-day);
  - `76f5c8d` +24 (nausea-next-to-dose).
- [E] Pieces were extracted when a slice needed them: `drug-aware-cycle-day/plan.md:167` (DoseLogForm) and
  dose-history-view (DoseHistory).
- [E] `dashboard-hierarchy/plan.md:144` "Leave the frontmatter data logic as it is" is a scope fence, and
  `plan.md:15` names "the 'dashboard has grown long' problem".
- [E] Queries in frontmatter are the pattern every slice copied: `first-dose-to-mealplan/plan.md:12`.

**Feasibility**

- (a) Extract-function: a view-model builder (`dashboardView(loaded, todayIso)`) after C1's loader. Template parts
  become components. 3–4 commits.
- (b) `dashboard.astro`, 1–2 new services files, and possibly new components. The template split would touch
  `dashboard-hierarchy.repo.test.ts` (it reads the page source for order) and `color-scan`/`copy-scan`, which walk
  every `.astro` file [E].
- (c) Unit tests cover the pieces. E2E covers the composition, but only in the `smoke` job.
- (d) First prerequisite: C1. Then unit tests on the view model, with oracles from the PRD.
- (e) M. Value after C1 is mostly readability [I].

### C3. POST route skeleton duplicated in 10 routes

**Current shape**

- [E] Route sizes: `doses.ts` 43 lines, `doses/update` 54, `doses/delete` 50, `weights.ts` 43, `weights/update` 54,
  `weights/delete` 50, `profile` 67, `nausea` 43, `revoke` 48, `account/delete` 54.
- [E] In `doses.ts`, about 30 of the 43 lines are skeleton: formData `:9`, safeParse and redirect `:13-16`,
  client `:18-21`, user `:23-26`, log and error redirect `:36-40`, success `:42`.
- [E] Each route hard-codes its target page 4–6 times (e.g. `weights/update.ts:21,26,31,46,50,53`).
- [E] No redirect or URL helper exists. `errors.ts` only maps codes:
  - `validationErrorCode` `:238`;
  - `doseSaveErrorCode` `:248`;
  - `weightSaveErrorCode` `:252`;
  - `authErrorCode` `:216`.
- [E] Deviations from the skeleton:
  - `account/delete.ts` uses `delete_error=` (`:19,24,30,39`), checks the user before the client, and redirects to
    `/?deleted=1` (`:53`);
  - `summary/share.astro:26-56` runs the same steps in another order inside page frontmatter.
- [E] `errors.test.ts:163-189` regex-scans every `context.redirect(...)` call under `src/pages/api` (65 calls today).
  It forbids raw error text and hard-coded encoded literals in redirects.

**History and intent: verdict DELIBERATE COPY, never weighed against a helper (UNKNOWN as a design choice)**

- [E] The skeleton was copied from the starter on purpose: `profile-weight-goal/plan.md:18` ("canonical
  redirect-with-error-query-param API route pattern to replicate").
- [E] Later plans repeat it: `weight-log/plan.md:134` "Same shape as the dose routes";
  `summary-share-revoke/plan.md:195`.
- [E] Only the code mappers were shared (`7dbe606`, polish-error-messages).
- [E] `route-error-paths/plan.md:61` "No production code changes for the seam" constrains the test seam, not a helper.
- [U] No document or PR read argues for or against a shared handler.

**Feasibility**

- (a) No wrapper exists, so a helper would be a new abstraction. The fitting strategy is Branch by Abstraction: add
  `postRoute({ schema, page, write })` and migrate one route per commit, about 11 commits.
  - A redirect helper would bypass the `errors.test.ts:163-189` scan unless the scan moves with it [E].
  - Per-route differences (target page, code mapper, 0-row rule, `delete_error=`) would become parameters [I].
- (b) 10 route files and 1 helper; `route-harness.ts` unchanged.
- (c) Route-handler tests exist only for:
  - `POST /api/doses` (`doses.route.test.ts:24`);
  - `doses/delete` (`:56`);
  - `weights/delete` (`weights.route.test.ts:22`);
  - `account/delete` and `auth/signout` (`account-auth.route.test.ts`).

  There are none for `doses/update`, `weights` (create), `weights/update`, `nausea`, `profile` or `revoke`. Smoke and
  isolation smoke cover all of them over HTTP (`smoke` job) [E].

- (d) First prerequisite: route-handler tests for the 6 untested skeleton routes, pinning for each:
  - the validation redirect;
  - `service_unavailable`;
  - `not_signed_in`;
  - a forced failure, with the logged code;
  - 0 rows → `*_invalid`;
  - the success code.

  These are possible without touching the routes (the §6.6 seam).

- (e) M, mostly tests. [I] Those tests remove most of the risk on their own: the skeleton is short, stable, and
  repeated on purpose.

### C4. Auth for `/api/*` checked per handler

**Current shape**

- [E] `middleware.ts:6` lists pages only, and the prefix match at `:33` never matches `/api/*`.
- [E] Every skeleton route reads `locals.user` after validation and after the client check: `doses.ts:23`,
  `doses/update.ts:29`, `doses/delete.ts:26`, `weights.ts:23`, `weights/update.ts:29`, `weights/delete.ts:26`,
  `profile.ts:38`, `nausea.ts:22`, `revoke.ts:21`.
- [E] Exceptions to that order:
  - `account/delete.ts:22` checks before the client;
  - `summary/export.ts:32` (GET) and `share.astro:28` check before validation and send the user to `/auth/signin`.

**History and intent: verdict UNKNOWN reason, but the resulting contract is deliberate**

- [E] The initial commit `a03caab` already had `PROTECTED_ROUTES = ["/dashboard"]` with self-checking auth routes;
  later commits only appended page prefixes.
- [E] Route plans made "no user → `not_signed_in`" part of each route's contract:
  - `polish-error-messages/plan.md:175`;
  - `nausea-day-log/plan.md:117`;
  - verified in `nausea-day-log/decisions.md:37`.
- [E] `cross-account-http-proof/research.md:71` records the exclusion as a fact, with no reason given.

**Feasibility**

- (a) The gate exists (`middleware.ts:31-34`). Adding `/api/` (minus `/api/auth/`) is 2 commits.
  - It changes the response: an anonymous POST would get 302 `/auth/signin` before parsing, instead of
    `?error=not_signed_in`.
  - `smoke-isolation.mjs:754-759` relies on `/profile?delete_error=not_signed_in` from `account/delete`.
- (b) `middleware.ts` plus tests. The handler checks would stay as defence in depth.
- (c) `middleware.route.test.ts:22-44` pins only GET `/dashboard`. Nothing pins an anonymous API response.
- (d) First step: middleware tests for anonymous POSTs (`/api/doses` passes through today, `/api/auth/signin` must
  keep passing through). No code change needed.
- (e) S in code. [I] What an anonymous API POST should answer is a response-contract decision, not a structural one.

### C5. `errors.ts` depends on two service formatters

**Current shape**

- [E] `errors.ts:1` imports `formatDoseDate` from `services/doses`; `errors.ts:2` imports `formatWeightKg` from
  `services/weights`.
- [E] They are used only in `weightChartCaption` (call at `:113`) and `timelineSinceNote` (call at `:267`).
- [E] `formatDoseDate` (`services/doses.ts:48-55`) is a pure pl-PL date formatter. It is used for weight dates as
  well as dose dates: 34 grep lines in 13 files across `src`, `tests` and `scripts` (ast-grep: 22 identifiers in `.ts`
  and `.astro` frontmatter, in the same 13 files; the other lines are template uses).
- [E] `formatWeightKg` is referenced in 7 files.
- [I] The edge makes `errors.ts` (40 direct importers, per the source report) reachable from the dose service. That
  inflates the transitive blast radius of `services/doses.ts` (34 by dependency-cruiser) without a real coupling.

**History and intent: verdict ACCIDENTAL edge inside a DELIBERATE placement**

- [E] The import was added in `205b41a` (weight-trend-chart p1) for the chart caption (`weight-trend-chart/plan.md:99`),
  then reused in `d32bb99` (combined-timeline p1, `plan.md:64`).
- [E] The deliberate part is that copy lives in `errors.ts`:
  - `combined-timeline/plan.md:15` "Copy lives as `as const` objects in `src/lib/errors.ts`";
  - `dose-edit/decisions.md:9` "the catalogue is the only existing copy module".
- [E] The import direction and the dose-named formatter were never discussed.

**Feasibility**

- (a) Move both pure formatters to a dependency-free `src/lib/` module and keep re-exports from the services for one
  commit. Then migrate the importers. 2–3 commits.
- (b) With the re-exports kept: `errors.ts` plus the new module. Without them: 13 + 7 files.
- (c) `doses.test.ts` pins the formatter output. E2E specs import it for expected text. Lint and `astro check` (CI
  `ci` job) catch broken imports. `deps:check` shows the edge but is not in CI [E].
- (d) First prerequisite: none beyond the existing formatter tests. Optionally record `deps:check --reaches` before and
  after (it cannot see `.astro` imports).
- (e) S.

### C6. Success codes are untyped strings

**Current shape**

- [E] `successMessage(code: string)` (`errors.ts:186-189`) has no `SuccessCode` type; `ErrorCode` exists (`:191`).
- [E] Every success literal in the routes is a key of `SUCCESS_MESSAGES` (`:48-58`):
  - `1` (`doses.ts:42`, `profile.ts:66`);
  - `dose_updated`, `dose_deleted`;
  - `weight_saved`, `weight_updated`, `weight_deleted`;
  - `nausea_saved` / `nausea_cleared` (`nausea.ts:42`);
  - `share_revoked`.
- [E] `profile.astro:48` compares `=== "1"` directly.
- [E] `expectSuccessRedirect` takes `code: string` (`route-harness.ts:217`).
- [E] Error codes are also string literals at the redirect sites; `ErrorCode` types only the mapper results.

**History and intent: verdict PARTLY DELIBERATE**

- [E] The `null` fallback is chosen and pinned: `dose-edit/plan.md:122` and `errors.test.ts:256-263`.
- [E] The generic `success=1` is chosen: `dose-delete-any/decisions.md:18`.
- [U] Typing was never discussed.

**Feasibility**

- (a) Copy the `ErrorCode` approach to success codes. 1–2 commits; it fits inside C3's route tests.
- (b) `errors.ts` plus 9 routes.
- (c) `expectErrorRedirect` checks codes against the map, for the tested routes only.
- (d) A repo-scan test over `success=` literals is possible, but test-plan §8 excludes new repo-scan contracts. The C3
  route tests cover the same ground.
- (e) S. [I] The debt cost is low today, because every literal resolves.

### C7. Hand-written types, untyped Supabase client

**Current shape**

- [E] `types.ts` is entirely hand-written: `Profile` `:3-9`, `Drug` `:11`, `Dose` `:13-17`, `Meal` `:40-47`,
  `WeightEntry` `:57-61`.
- [E] Neither client takes a `Database` generic (`supabase.ts:10`, `supabase-admin.ts:8`). The services derive the
  client type as `NonNullable<ReturnType<typeof createClient>>` (`doses.ts:7`, `weights.ts:7`, `nausea.ts:5`,
  `summary-share.ts:8`, `summary-export.ts:6`).
- [E] `dashboard.astro:36-41` repeats a `ProfileRow` interface (report: type; a second one is at `profile.astro:17`),
  and `:86`, `:98` assign untyped query data.
- [E] Field names repeat as string literals at every hop:
  - form (`DoseLogForm.astro:24,32,51`);
  - `form.get` (`doses/update.ts:15-17`);
  - zod (`services/doses.ts:10-16`);
  - columns (`doses/update.ts:38`).

  Weights already differ between form and DB: `weight` → `weight_kg` (`weights/update.ts:17,38`).

- [E] The only compile-time link between a runtime list and a type is `DRUGS satisfies readonly Drug[]`
  (`drugs.ts:3`).

**History and intent: verdict ACCIDENTAL (generation never considered)**

- [E] The rule "shared types go in `src/types.ts`" comes from the starter CLAUDE.md (`a03caab`) and is still there.
- [E] `profile-domain-foundation/plan.md:143` chose raw column names with no DTO mapping. It rejected a mapping
  layer, not code generation.
- [E] There are no hits for `supabase gen`, `database.types` or a `Database` type in `context/foundation/`,
  `context/archive/` or `CLAUDE.md`.

**Feasibility**

- (a) Branch by Abstraction:
  1. generate `src/database.types.ts` and commit it unused;
  2. type the clients;
  3. fix the type errors;
  4. map `types.ts` entities onto generated row types one at a time.

  4–6 commits.

- (b) Files that change:
  - `supabase.ts`, `supabase-admin.ts`;
  - the 5 client-type aliases (names unchanged);
  - every query site that reads `any` rows (the dashboard, `summary.astro`, the services);
  - `route-harness.ts` typing;
  - `types.ts` (16 `.ts` + 4 `.astro` importers, per the source report).
- (c) `astro check` and type-checked lint in CI's `ci` job catch the fallout. pgTAP covers the schema, not the TS
  types.
  - Generation needs a database: `supabase gen types typescript --local` (Docker plus `supabase start`), and the CLI
    is already a devDependency (`package.json:70`).
  - CI's `ci` job has no database, so the file must be committed. A drift check (`git diff --exit-code` after
    generating) fits only in the `smoke` job, which starts local Supabase [E].
- (d) First prerequisite: generate and commit the types unused, and add a drift step to the `smoke` job. This makes
  no runtime change.
- (e) M–L. [U] The number of type errors after typing the clients is unknown until the types are generated.

### C8. Duplicated query ordering

**Current shape**

- [E] `latestDoseQuery` and `doseHistoryQuery` (`services/doses.ts:20-40`) share the select and the double order.
  The comments at `:19` and `:32` ask to keep them identical.
- [E] Weights have the same pair (`weights.ts:37-52`, ordered by `entry_date desc`). There the
  `weight_entries_user_date_key unique (user_id, entry_date)` constraint
  (`20261012140000_create_weight_entries.sql:15`) makes a missing tie-break harmless.
- [E] No unit test asserts the query ordering. `doses.test.ts:23` covers only `doseHistoryView`.

**History and intent: verdict DELIBERATE CONSTRAINT**

- [E] `dose-history-view/decisions.md:9` chose to keep `latestDoseQuery` untouched and add a separate
  `doseHistoryQuery` "with the same ordering … true by construction, at the cost of one extra indexed read".
- [E] `plan.md:57` says "duplicated by design". `decisions.md:48` (impl-review F2) records "ordering guarded by
  comment only → SKIPPED".
- [I] A shared `.order()` helper keeps that decision; deriving the latest dose from the history list would reverse
  it.

**Feasibility**

- (a) Guard: a unit test with a recording fake client that asserts both builders call
  `.order("dose_date", desc)` and then `.order("created_at", desc)`. 1 commit, and it touches no production code.
- (e) S.

## 3. Refactor opportunities (ranked)

Ranked by cost of the debt (who is hurt, how often the code changes, what history says) against the cost of the
change (blast radius, missing guards, steps). This is a proposal for the planning session, not a decision.

### 1. C1: dashboard load step → services loader with failure flags

- **Current → target.** Today the 6 reads sit inline in page frontmatter, drop their errors, and render a failure
  as empty (`dashboard.astro:56-107`). The target is a `src/lib/services/` loader that takes the client and
  `todayIso` and returns the data plus one failure flag per section. It logs each failed read and keeps today's
  recorded fallbacks. The page renders "could not be loaded" copy for a failed section, the way `summary.astro`
  already does. In pattern terms, the page stays a Transaction Script with one step extracted. No new layer.
- **Why first.**
  - Debt cost: it is the only candidate where a user sees a wrong state. After a successful save, a failed read
    shows "no doses" and no cycle or plan, and nothing is logged. A failed profile read shows the plan without the
    dietary exclusions (R5). It breaks the accepted rule `lessons.md:68-73` and is tracked as R6 and audit D3.
  - Correction (plan review, 2026-12-06): an earlier version said the user "may log again". A repeat log of the same
    drug and date is refused by a trigger (`20261011120000_doses_refuse_duplicate.sql:25`, copy `dose_duplicate`,
    `errors.ts:17`), so only a log under a different date gets through. The weight of C1 rests on invisible failures
    and the R5 case, not on double logging. The ranking still holds: C7 and C5 have no state a user sees.
  - History: it was deferred twice and never decided (`route-error-paths/decisions.md:5-9`).
  - Change cost: an in-repo pattern exists (`summary.astro:34-78`, `loadNauseaCounts`), and the test-plan already
    prescribes the target shape (§6.6). Cost is M.
- **Blast radius.**
  - `dashboard.astro`, 1 new service file plus its test, and new copy in `errors.ts`.
  - `dashboard-hierarchy.repo.test.ts` pins template order and stays untouched.
  - `dashboard.astro` co-changes in 50% of dose commits, so it conflicts with parallel dashboard work.
- **Incremental path.**
  1. Move the 6 reads into a loader verbatim, with no behaviour change, plus a characterization test.
  2. Add the error logs (log-only, still no UI change).
  3. Add the failure flags and failure copy.

  Each step is one commit that can be reverted on its own. Existing E2E is the net for step 1.

- **First prerequisite step.** A characterization test of the moved loader under the route-harness stub. For each
  of the 6 reads it pins today's fail-soft result:
  - profile weight is used when the weight read fails;
  - meals are empty;
  - the history is empty;
  - nausea stays unticked.
- **Unknown to plan for.** [U] Whether the dashboard should show one combined failure message or one per section;
  `summary.astro` shows one per section, `timeline.astro` one combined. This is a copy and UX choice for planning.

### 2. C7: generated database types, guard-first

- **Current → target.** Today the types are hand-written, the clients are untyped, and query rows reach the pages
  as `any`. Names repeat across form, route, zod and columns with nothing checking them (P7). The target is a
  committed `src/database.types.ts` generated from the migrations, clients typed `<Database>`, and the `types.ts`
  entities derived from the generated rows. A drift check in CI fails when a migration changes without
  regenerating.
- **Why second.**
  - Debt cost: the source report lists five hand-synced seams, and no tool checks the column side of them. This
    candidate turns drift between DB columns and TS row types into compile errors. That covers the DB end of the
    field-name seam and every hand-written entity in `types.ts`. [I] It does not cover CHECK value sets (the drug
    list), the duplicate trigger mapping or the share SQL; those keep their guard tests (N4).
  - History: generation was never considered (accidental).
  - Change cost: M–L, and the size of the type-error fallout is unknown. It needs Docker locally and fits only in
    the `smoke` CI job. It ranks below C1 because no user-visible failure is known today [I].
- **Blast radius.** `supabase.ts`, `supabase-admin.ts`, 5 service type aliases, the query sites with `any` rows,
  `route-harness.ts`, `types.ts` (20 direct importers), and `.github/workflows/ci.yml` (`smoke` job).
- **Incremental path.**
  1. Generate and commit the types unused, and add the drift step. No runtime change.
  2. Type the server client and fix the errors.
  3. Type the admin client.
  4. Derive the `types.ts` entities one at a time.

  This is Branch by Abstraction: each step builds and ships.

- **First prerequisite step.** Generate the types from local Supabase with the 12 migrations applied. Then add a
  `smoke`-job step that regenerates and runs `git diff --exit-code`, and prove it red by changing a migration
  locally.
- **Unknown to plan for.** [U] Whether `--local` generation works with this repo's `config.toml`, and how many errors
  typing the clients creates. Both need a spike before the plan fixes its phase count.

### 3. C5: move the formatters out of the services

- **Current → target.** Today `errors.ts` (the copy hub) imports `formatDoseDate` and `formatWeightKg` from two
  services. A dose-named formatter formats weight dates too. The target is a dependency-free `src/lib/` formatting
  module that `errors.ts`, the services and the components import. The services re-export it during the
  migration.
- **Why third.**
  - Debt cost: low but structural. The edge makes the 40-importer hub reachable from the dose service. That
    distorts every blast-radius reading of `services/doses.ts` (34 transitive dependants, most of them through this
    one import).
  - Change cost: S, 1 commit with re-exports.
  - History: the edge is accidental, while the copy placement in `errors.ts` is deliberate and stays.
- **Blast radius.** `errors.ts` plus the new module, if the re-exports are kept. Otherwise 13 files for
  `formatDoseDate` and 7 for `formatWeightKg`.
- **Incremental path.**
  1. Add the module, re-export from the services, and switch `errors.ts`.
  2. Migrate the importers.
  3. Drop the re-exports.
- **First prerequisite step.** No new test is needed: `doses.test.ts` pins the formatter output, and lint plus
  `astro check` in the `ci` job catch broken imports. Record `deps:check` reachability before and after as the
  proof.

### Considered and rejected (or deferred)

| Candidate                     | Verdict                                   | Why                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **C2** dashboard hotspot      | deferred until after C1                   | Most of the page's size is template. The rules are already in services. A template split touches 3 repo-scan contracts. C1 removes the part that hurts users.                                                                                                                                                                                                      |
| **C3** route skeleton         | rejected as a refactor; **guard instead** | The skeleton is deliberately copied per route (a Transaction Script per route, `profile-weight-goal/plan.md:18`, `weight-log/plan.md:134`). Each route is about 50 lines and stable. The risk is untested branches in 6 routes, which route-handler tests remove without a new abstraction. A helper would also bypass the `errors.test.ts:163-189` redirect scan. |
| **C4** API auth in middleware | rejected                                  | It changes the response contract (`not_signed_in` → sign-in redirect) that route plans and smoke rely on (`nausea-day-log/plan.md:117`, `smoke-isolation.mjs:754-759`). RLS already protects writes. If wanted, it is a contract decision, not a refactor.                                                                                                         |
| **C6** typed success codes    | rejected as standalone                    | Every success literal already resolves (low debt cost). The `null` fallback and generic `success=1` are recorded choices. It folds into the C3 route tests if those are planned.                                                                                                                                                                                   |
| **C8** shared dose ordering   | rejected as a refactor; **guard instead** | It is a deliberate constraint (`dose-history-view/decisions.md:9`, `plan.md:57`). A recording-fake unit test pins the ordering; a shared builder is optional and would keep the decision.                                                                                                                                                                          |

Cheap guards that fall out of this analysis and need no structural change: route-handler tests for the 6 untested
skeleton routes (C3, N3, N7), the ordering test (C8), and middleware tests for anonymous API POSTs (C4).

## Weryfikacja twierdzeń (ast-grep)

Method: ast-grep 0.51.3 over `src`, `tests` and `scripts` at `dfb2971` (no source file modified in the working tree).
`.astro` frontmatter was extracted to `.ts` with line numbers kept (27 files); templates are not parsed, so template
uses are counted by grep. Every ast-grep zero was cross-checked with grep: real zeros say "zero confirmed"; a pattern
error was fixed and re-run.

| #   | Claim (candidate)                                                                                           | Verdict                  | Evidence (file:line)                                                                                                                                                                                                                                                                                                                    | Method (pattern / rule)                                                                                                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1  | Dashboard drops `error` on 6 reads, and no other read in the repo does (C1)                                 | confirmed                | 6 hits, all `dashboard.astro:57-62`; none in `src/pages/api`, `src/lib`, middleware or other frontmatter                                                                                                                                                                                                                                | YAML rule `object_pattern` has `data` (pair or shorthand), not `error`                                                                                                                                |
| V2  | Failure-flag pattern exists in `summary.astro` and `timeline.astro` (C1)                                    | confirmed + refined      | `let $V = false` → `summary.astro:34-37` (4 flags), `timeline.astro:16`; `logLookup` defined in both, `summary.astro:40` and `timeline.astro:28`                                                                                                                                                                                        | `let $V = false`; `function logLookup($$$) { $$$ }`                                                                                                                                                   |
| V3  | No services function takes a client and returns data plus a failure flag (C1)                               | confirmed + refined      | exported async functions in `src/lib`: exactly 4, `nausea.ts:83`, `summary-share.ts:36,98`, `summary-export.ts:66`; none returns a `failed` key; `fetchAllRows` returns `{ rows, error }` via a page callback                                                                                                                           | first pattern `export async function $N($$$) { $$$ }` gave 0 (misses return-type annotations; grep found 4); fixed with rule `function_declaration` regex `^async function` inside `export_statement` |
| V4  | `loadNauseaCounts` is called by `summary.astro:76`, not by the dashboard (C1)                               | confirmed                | 1 production call, `summary.astro:76`; 4 in `nausea.test.ts:155-180`; 0 in `dashboard.astro` (grep 0)                                                                                                                                                                                                                                   | `loadNauseaCounts($$$)`                                                                                                                                                                               |
| V5  | `errors.ts` imports exactly two service formatters (C5)                                                     | confirmed                | `errors.ts:1` (`services/doses`), `errors.ts:2` (`services/weights`); no other imports                                                                                                                                                                                                                                                  | `import { $$$ } from $S`                                                                                                                                                                              |
| V6  | `formatDoseDate`: 34 references in 13 files; `formatWeightKg`: 7 files (C5)                                 | refined                  | `formatDoseDate`: 22 identifiers in `.ts` and frontmatter, in 13 files; grep 34 lines in the same 13 files (the rest are template uses). `formatWeightKg`: 11 identifiers, 7 files (grep 7)                                                                                                                                             | identifier pattern + grep                                                                                                                                                                             |
| V7  | The formatters are used in `errors.ts` only by the chart caption and timeline note (C5)                     | confirmed, lines refined | calls `errors.ts:113` (both formatters) and `:267` (`formatDoseDate`)                                                                                                                                                                                                                                                                   | `formatDoseDate($$$)`, `formatWeightKg($$$)`                                                                                                                                                          |
| V8  | Client type alias derived in 5 services (C7)                                                                | confirmed                | `doses.ts:7`, `weights.ts:7`, `nausea.ts:5`, `summary-share.ts:8`, `summary-export.ts:6`; a 6th copy in `nausea.test.ts:137`                                                                                                                                                                                                            | `type $T = NonNullable<ReturnType<typeof createClient>>`                                                                                                                                              |
| V9  | No client is typed with a `Database` generic; no generated types file (C7)                                  | confirmed                | `createServerClient<$T>` → 0, `createClient<$T>` → 0, zero confirmed (grep for `Database` in `src` → 0); untyped calls `supabase.ts:10`, `supabase-admin.ts:8`                                                                                                                                                                          | generic-call patterns + grep                                                                                                                                                                          |
| V10 | Direct importers: `types.ts` 16 + 4, `errors.ts` 26 + 14, `services/doses` 9 + 10 (C5, C7)                  | confirmed                | same counts re-derived at `dfb2971`                                                                                                                                                                                                                                                                                                     | `kind: import_statement`, paths resolved (`@/` and relative)                                                                                                                                          |
| V11 | Route-handler tests exist for 5 routes only (C3)                                                            | confirmed                | imports in `src/test/routes`: `api/doses`, `api/doses/delete`, `api/weights/delete`, `api/account/delete`, `api/auth/signout` (+ middleware)                                                                                                                                                                                            | `await import($P)` + grep of `pages/api` imports                                                                                                                                                      |
| V12 | 65 `context.redirect(...)` calls under `src/pages/api` scanned by `errors.test.ts` (C3)                     | confirmed                | 65 (ast-grep) = 65 (grep)                                                                                                                                                                                                                                                                                                               | `context.redirect($$$)`                                                                                                                                                                               |
| V13 | Every success code used in a route is a key of `SUCCESS_MESSAGES` (C6)                                      | confirmed + refined      | 8 literal `success=` redirects + 1 template choice (`nausea.ts:42`, `nausea_saved`/`nausea_cleared`); all 9 keys of `errors.ts:48-58` are used, none missing; `account/delete.ts:53` uses `/?deleted=1`                                                                                                                                 | grep `success=[a-z_0-9]+` (string contents; ast-grep cannot match inside template literals)                                                                                                           |
| V14 | Skeleton routes check the user after validation (C4)                                                        | confirmed, lines refined | `safeParse` precedes `if (!user)` in all 10 skeleton routes; checks at `doses.ts:24`, `doses/delete.ts:27`, `doses/update.ts:30`, `weights.ts:24`, `weights/update.ts:30`, `weights/delete.ts:27`, `profile.ts:39`, `nausea.ts:23`, `revoke.ts:22`, `account/delete.ts:23` (the cited lines are the `locals.user` reads one line above) | `$S.safeParse($$$)`, `if (!user) { $$$ }`                                                                                                                                                             |
| V15 | `dashboard-hierarchy.repo.test.ts` reads only `dashboard.astro` and pins template, not frontmatter (C1, C2) | confirmed + refined      | one `readFileSync` (`:7`); tests `:42,52,59` plus `it.each` at `:67,79`, all on markup                                                                                                                                                                                                                                                  | `readFileSync($$$)`, `it($N, $$$)` + grep `it.each`                                                                                                                                                   |
| V16 | The two dose queries share one ordering, and no unit test asserts it (C8)                                   | confirmed + refined      | `.order("dose_date").order("created_at")` → `doses.ts:21,34`, and the ascending export `summary-export.ts:84` (with an `id` tie-break); `.order(` in tests → 0, zero confirmed by grep; `route-harness.ts:86` already records `order` calls                                                                                             | `$Q.order("dose_date", $A).order("created_at", $B)`, `$X.order($$$)`                                                                                                                                  |
| V17 | Route sizes 43–67 lines; `dashboard.astro` 445 lines (C2, C3)                                               | confirmed                | `wc -l`: doses 43, doses/update 54, doses/delete 50, weights 43, weights/update 54, weights/delete 50, profile 67, nausea 43, revoke 48, account/delete 54; dashboard 445                                                                                                                                                               | line count (not a structural pattern)                                                                                                                                                                 |
| V18 | `PROTECTED_ROUTES` lists pages only (C4)                                                                    | confirmed                | `middleware.ts:6`: 6 page prefixes, no `/api`                                                                                                                                                                                                                                                                                           | read                                                                                                                                                                                                  |
| V19 | `dashboard.astro` repeats a `ProfileRow` type (C2, C7)                                                      | refined                  | it is an `interface` (`dashboard.astro:36`); a second `ProfileRow` interface is at `profile.astro:17`                                                                                                                                                                                                                                   | `type ProfileRow = $T` → 0 (grep showed `interface`); `interface ProfileRow { $$$ }` → 2                                                                                                              |

**Effect on the ranking.** No result undermines a ranked or rejected candidate. Three results add inputs for the
planning session (do decyzji na etapie planowania):

- V3: `fetchAllRows`' `{ rows, error }` result is a second in-repo shape C1's loader could copy, next to the
  `summary.astro` flags.
- V16: `route-harness.ts:86` already records `.order(...)` calls, so the C8 guard test needs no new fake client.
- V19: a second hand-written `ProfileRow` (`profile.astro:17`) is one more site C7 would replace.

## Code References

- `src/pages/dashboard.astro:36-41,55-108,110-130` — local `ProfileRow`, load step, fallback comments, derivation
- `src/pages/summary.astro:34-78,174,242-244` — failure-flag and `logLookup` pattern
- `src/pages/timeline.astro:16,28-31,41-60` — single `failed` flag
- `src/lib/services/nausea.ts:83-103` — `loadNauseaCounts`, the only client-taking loader
- `src/lib/services/doses.ts:7,18-40,48-55` — client type alias, ordering pair, `formatDoseDate`
- `src/lib/errors.ts:1-2,48-58,186-191,238-252` — service imports, success catalogue, code types and mappers
- `src/lib/errors.test.ts:163-189,256-263` — redirect scan, success-message fallback pin
- `src/lib/dashboard-hierarchy.repo.test.ts:7,42-59` — reads `dashboard.astro`, pins template order
- `src/middleware.ts:6,31-34` — `PROTECTED_ROUTES` and redirect
- `src/lib/supabase.ts:10`, `src/lib/supabase-admin.ts:8` — untyped clients
- `src/types.ts:3-61` — hand-written entities
- `src/test/route-harness.ts:211,217` — error/success redirect asserts
- `supabase/migrations/20261012140000_create_weight_entries.sql:15` — unique `(user_id, entry_date)`
- `.github/workflows/ci.yml` — `ci` job (sync, lint, unit + route + repo-scan, hooks, astro check, build); `smoke` job
  (local Supabase, pgTAP, build, preview, smoke, isolation, E2E, empty-DB check)

## Architecture Insights

- **The dominant pattern is the Transaction Script.** Each POST route and each page frontmatter is one procedure,
  and the rules are pure functions in `src/lib/services/`. The candidates that fit that pattern are small
  extractions (C1, C5). The ones that would add a layer (C3 helper, C2 view model) buy less.
- **Failure handling has three shapes:** dropped (dashboard), logged-and-null (`loadNauseaCounts`), and
  logged-and-flagged (summary, timeline). C1 would converge the dashboard on the third.
- **CI split:** everything without a database runs in `ci`. Anything needing Supabase (pgTAP, smoke, E2E, a type
  drift check) runs only in `smoke`. `deps:check` and mutation runs are not in CI, and the merge gate is advisory
  (test-plan §3).

## Historical Context (from prior changes)

- `context/archive/2026-11-03-route-error-paths/{plan.md:46-51,61, decisions.md:5-9}` — `page-load-error-states`
  deferred; the test seam changed no production code.
- `context/archive/2026-10-12-dose-history-view/{plan.md:57,116, decisions.md:9,20,21,48}` — ordering duplicated by
  design; empty state on query error accepted.
- `context/archive/2026-10-12-protein-target-from-log/decisions.md:31` — the weight fallback is deliberate.
- `context/archive/2026-10-12-dose-edit/decisions.md:9,33` — catalogue is the only copy module; route lookup error
  fixed.
- `context/archive/2026-10-12-dose-delete-any/decisions.md:18` — generic `success=1` kept on purpose.
- `context/archive/2026-09-24-profile-weight-goal/plan.md:18`, `2026-10-12-weight-log/plan.md:134` — route skeleton
  copied deliberately.
- `context/archive/2026-09-24-profile-domain-foundation/plan.md:143` — raw column names, no DTO layer.
- `context/archive/2026-10-31-dashboard-hierarchy/plan.md:15,144` — "dashboard has grown long" named; data logic
  fenced out of scope.
- `context/audits/observability/2026-11-03_dose-log.md` — D3 (dashboard reads), D4/D5 (log fields).

## Related Research

- `context/changes/post-flow-analysis/research.md` — the source report (debt list, blast radius, ast-grep
  verification) this ranking builds on.
- `context/archive/2026-11-03-route-error-paths/research.md` — route error paths, predecessor of C1/C3 inputs.
- `context/map/repo-map.md` — risk zones and the hotspot/co-change signals.

## Open Questions

- [U] C1: one combined or per-section failure message on the dashboard (copy/UX choice).
- [U] C7: whether `supabase gen types --local` works with this repo's `config.toml`, and the size of the type-error
  fallout. A spike is needed before phase sizing.
- [U] C4: why `/api/*` was left out of `PROTECTED_ROUTES`. No record exists; it may be the starter's default.
- [U] C3/C6: no record that a shared route handler or a typed success code was ever weighed; PR bodies other than
  #33 were seen by title only.
- Carried over from the source report: Astro `checkOrigin` default, surviving Stryker mutants in `services/doses.ts`,
  production duplicate doses.
- Stopped as business or product questions (B1–B3): a date floor for `dose_date`, where a user may delete a dose,
  the generic `success=1` wording.
