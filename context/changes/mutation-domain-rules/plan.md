# Mutation-test the domain rules (test-plan Phase 2) Implementation Plan

## Overview

Prove that the unit tests for the cycle-day, dose, protein-target, meal-plan and taper rules fail
when those rules are broken (test-plan R3, R5). Stryker with the Vitest runner mutates the five
services. Every survived or uncovered mutant is triaged. Assertions are added only for real gaps,
with expected values taken from the PRD, `protein-rule-sources.md` or the archived rule contracts,
never from running the function. Mutation testing stays an ad hoc review signal: not in CI, not a
per-commit gate, no score threshold.

## Current State Analysis

From `research.md` (same folder):

- The five services and their tests are small: 107 tests in five files, about 0.4 s.
- Three rule functions have no unit test: `taperScheduleFor` and `parseTaperDrug`
  (`src/lib/services/taper.ts:20-37`) and `DoseFieldsSchema` (`src/lib/services/doses.ts:10-16`).
- R5's challenged assumption holds: the only exclusion test passes one exclusion
  (`mealplan.test.ts:66-68`), so `every → some` on `mealplan.ts:39` is predicted to survive.
- The taper loops iterate the implementation's own ladder (`taper.test.ts:16-34`), so an emptied
  ladder passes. Wegovy's missed-dose window is only checked relative to `DRUG_CYCLE_RULES`
  (`cycle.test.ts:16`). The protein source labels rendered as citation text
  (`dashboard.astro:323`, `:336`) are not pinned.
- The "latest dose" ordering lives in Supabase query builders (`doses.ts:20-40`) and is proven by
  the smoke step "dashboard follows the remaining older dose" (`scripts/smoke.mjs:269`), not by a
  unit test.
- Stryker has no number-literal mutator, so constants (7-day cycle, windows, 1.2 g/kg, 50 kg,
  20 g, 4 weeks, ladder values) are not mutated. Boundaries are reached through operator mutants.
- Tooling on paper: `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10.1.1, peer
  `vitest >=2.0.0`, `node >=22`. The repo has Vitest 5.0.3 and Node 22.14.0. Not yet run.

## Desired End State

- `npm run test:mutation` runs Stryker on the five services (incremental, reports in a gitignored
  folder). `npm run test:mutation -- --mutate "<file>:<lines>"` narrows a run.
- `context/changes/mutation-domain-rules/triage.md` lists every survived and no-coverage mutant
  from the baseline with a class (real gap / equivalent / not worth pinning) and a one-line reason,
  plus the number-literal constants Stryker cannot reach and whether each is pinned literally.
- Every real gap has a test whose expected value cites its oracle, and the final re-run shows those
  mutants killed. Each new test was seen red under a deliberate break.
- `test-plan.md` §6.8 explains how to run and triage; §4 Phase 2, §3 and §1 R3/R5 statuses reflect
  the result. `CLAUDE.md` has a short mutation-testing note.

Verify by: `npm run test:mutation` final report, `triage.md`, `npm test`, `npm run lint`.

### Key Discoveries:

- `vitest.config.ts:1-12` is plain Vitest with a config-relative `@` alias, so the sandbox copy
  resolves to the mutated `src/`.
- `tsconfig.json` includes `**/*` and excludes only `dist`, so a leftover `.stryker-tmp/` sandbox
  (a full copy of `src/`) or `reports/` would be picked up by `npx astro check` and the Stop hook.
- `eslint.config.js:81` includes `.gitignore`; Prettier 3 reads `.gitignore` too. Gitignoring the
  sandbox and reports keeps lint and format off them.
- Oracles: cycle — `context/archive/2026-10-05-drug-aware-cycle-day/plan.md:14`, `:59-64`, `:126`;
  phase — `context/archive/2026-10-06-cycle-day-meal-plan/plan.md:37-39`, `:53`, `:57`;
  exclusions — PRD FR-006/FR-008; protein — `context/foundation/protein-rule-sources.md:9-19`,
  `:41-43`; taper — `context/archive/2026-10-05-therapy-exit-tapering-plan/plan.md:66` and
  `context/archive/2026-10-05-taper-multi-drug/plan.md:19-22`, Wegovy ladder SmPC cited at
  `taper.ts:9`; dose validation — PRD US-01 AC 1, `src/lib/errors.ts:21-23`.
- `weights.test.ts:3` imports `proteinTargetForProfile`; it will legitimately kill protein mutants.

## What We're NOT Doing

- No Stryker in CI, no pre-commit or pre-push hook, no agent hook, no `thresholds.break`. The score
  is reported, not targeted (test-plan §7).
- No mutation of `src/lib/drugs.ts`, other services, pages or API routes. `drugs.ts` constants are
  covered by literal assertions instead (Stryker would only mutate its labels and URLs).
- No change to production rule code. If a test exposes a rule bug, stop and record it as a
  FOLLOW-UP in `decisions.md`; do not fix it in this change.
- No inline `// Stryker disable` comments in source; equivalents are recorded in `triage.md` only.
- No unit test for the `latestDoseQuery` / `doseHistoryQuery` ordering (smoke covers it; see
  decision D4).
- No zod range tests beyond `DoseFieldsSchema`'s date and drug rules; other schemas stay with
  test-plan Phase 4 (`route-error-paths`, R8).
- No `@stryker-mutator/typescript-checker`.
- No change to the clinical placeholders (20 g, taper ladder, 4-week step); tests pin today's
  decided values, and a future clinician change updates them deliberately.

## Decisions taken on the user's behalf

Nobody could answer live; each decision is the Recommended / most conservative option.

| #   | Decision                     | Chosen                                                                                                    | Alternatives considered                                             |
| --- | ---------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| D1  | Complexity / question budget | MEDIUM; decisions D2–D8 taken by Recommended                                                              | LOW (skip D4–D6), HIGH                                              |
| D2  | Mutate scope                 | The five services only (`cycle`, `doses`, `protein`, `mealplan`, `taper`)                                 | Add `src/lib/drugs.ts`; whole `src/lib/services/`                   |
| D3  | `DoseFieldsSchema`           | Pin drug-required, date format and the today/tomorrow (Warsaw) boundary here                              | Defer all of it to Phase 4 (R8)                                     |
| D4  | Latest-dose ordering         | Triage as "not worth pinning: covered by smoke step at `scripts/smoke.mjs:269`"                           | Unit test with a recording Supabase stub asserting `.order()` calls |
| D5  | Equivalent mutants           | Recorded in `triage.md` only                                                                              | `// Stryker disable next-line <mutator>: reason` in source          |
| D6  | Reports and incremental file | `reports/mutation/` (HTML + JSON + incremental file), gitignored, local only                              | Commit the incremental file so others reuse it                      |
| D7  | Package versions             | Exact pins `@stryker-mutator/core@10.1.1`, `@stryker-mutator/vitest-runner@10.1.1` (same version)         | Caret ranges                                                        |
| D8  | Placeholder rules            | Pin current values (taper ladder, 4-week step, 20 g) with a comment that they are unreviewed placeholders | Skip pinning placeholders until a clinician confirms them           |

## Implementation Approach

Set up and prove the tool first, then take one baseline and triage it fully before writing any
test, so the gap phases work from evidence rather than from research predictions. Gap phases are
grouped by rule owner (taper, meal plan, cycle/dose/protein). Each gap phase:

1. writes the test from the oracle (cite the source in the test name or a one-line comment),
2. proves it red by applying the triaged mutant (or the constant change) by hand, running
   `npx vitest related <file> --run`, watching exactly the new test fail, and reverting,
3. re-runs `npm run test:mutation -- --mutate "<file>"` and records the mutant as killed in
   `triage.md`.

Research predictions that the baseline shows already killed are dropped. Baseline gaps the research
did not predict go to the phase that owns the file. If a gap phase ends with no gaps, it records
that in `triage.md` and closes.

The gap phases are suitable for `/10x-tdd`: the first test is named below in one sentence. Because
the rule code already exists, "red" is produced by the deliberate break, not by missing code.

## Critical Implementation Details

- **Sandbox leftovers.** Add `.stryker-tmp` and `reports` to `tsconfig.json` `exclude` (keeping
  `dist`) and to `.gitignore`, before the first run. Otherwise an interrupted run leaves a copy of
  `src/` that `astro check` and the Stop hook type-check.
- **Node version.** Run under Node 22 (`.nvmrc`); this machine's default is 24.10.0. Note in triage
  which version produced the baseline.
- **Date-dependent validation.** `DoseFieldsSchema` calls `todayInWarsaw(new Date())`
  (`doses.ts:15`); its tests must fix the clock with `vi.setSystemTime` (prior art:
  `weights.test.ts`) at a UTC instant where Warsaw is already the next day (e.g.
  `2026-10-05T22:30:00Z` → Warsaw `2026-10-06`), and restore real timers after.

## Phase 1: Stryker setup

Mode: `/10x-implement`.

### Overview

Install Stryker with the Vitest runner, scope it to the five services, add the npm script, keep its
output out of git, lint and type-check, and prove the runner works with this config.

### Changes Required:

#### 1. Dev dependencies

**File**: `package.json`, `package-lock.json`

**Intent**: Add the two Stryker packages as exact-pinned dev dependencies (D7).

**Contract**: `devDependencies` gains `@stryker-mutator/core` and `@stryker-mutator/vitest-runner`
at the same exact version (10.1.1 unless the dry run forces another; record it).

#### 2. Stryker config

**File**: `stryker.config.json` (new)

**Intent**: One config file that a reviewer can read; scope, runner and reports in one place.

**Contract**: `$schema` from the core package; `testRunner: "vitest"`;
`vitest.configFile: "vitest.config.ts"`; `coverageAnalysis: "perTest"`; `mutate` = the five
`src/lib/services/{cycle,doses,protein,mealplan,taper}.ts` files (no test files);
`reporters: ["clear-text", "progress", "html", "json"]` with HTML/JSON under `reports/mutation/`;
`incremental: true` with `incrementalFile: "reports/mutation/stryker-incremental.json"`;
`ignorePatterns` adding `dist`, `.astro`, `.wrangler`, `.claude`, `context`, `supabase`,
`reports`; no `thresholds.break`; default mutators (no `mutator.excludedMutations`).

#### 3. Script

**File**: `package.json`

**Intent**: A named entry point that accepts `--mutate` and `--force` passthrough.

**Contract**: `"test:mutation": "stryker run"`.

#### 4. Ignore files

**File**: `.gitignore`, `tsconfig.json`

**Intent**: Keep the sandbox and reports out of git, lint, format and `astro check`.

**Contract**: `.gitignore` gains `.stryker-tmp/` and `reports/` under a `# mutation testing`
comment; `tsconfig.json` `exclude` becomes `["dist", ".stryker-tmp", "reports"]`.

### Success Criteria:

#### Automated Verification:

- `npm ci` succeeds and `npx stryker --version` prints the pinned version
- `npm run test:mutation -- --dryRunOnly` (or the version's equivalent) passes its initial test run with the Vitest 5 runner
- `npm run test:mutation -- --mutate "src/lib/services/taper.ts"` completes and reports the `taperScheduleFor` mutants as NoCoverage (proves the scope and the report are real)
- `npm test`, `npm run lint` and `npx astro check` pass, and `git status` shows no files under `.stryker-tmp/` or `reports/`

#### Manual Verification:

- `reports/mutation/` HTML report opens in a browser and lists the five files only

**Implementation Note**: if the runner fails under Vitest 5, stop, record the error in
`decisions.md`, and do not downgrade Vitest or switch to the command runner without the user.

---

## Phase 2: Baseline run and triage

Mode: `/10x-implement`.

### Overview

Run Stryker once over all five files with `--force`, and classify every survived and no-coverage
mutant. No test or source changes in this phase.

### Changes Required:

#### 1. Triage record

**File**: `context/changes/mutation-domain-rules/triage.md` (new)

**Intent**: The evidence the gap phases work from, and the record that replaces research
estimates.

**Contract**: Header with date, Node version, Stryker version, runtime, totals per file (killed /
survived / no coverage / timeout / errors, score). One row per survived or no-coverage mutant:
`id | file:line | mutator | replacement | class | user-visible effect | oracle | owner phase |
status`. Class is one of `real gap`, `equivalent`, `not worth pinning`. A real gap names its
oracle source and owner phase (3, 4 or 5). `equivalent` explains why no input distinguishes it.
`not worth pinning` states why (another layer covers it, wording not user-facing, etc.). A second
table lists the number-literal constants Stryker cannot reach (cycle length, each drug's window,
1.2 g/kg, 50 kg, 2.0 g/kg, 20 g, `TAPER_STEP_WEEKS`, each ladder) with "pinned literally at
<test:line>" or "real gap → phase N". The research predictions (research.md, "Predicted survived")
are checked off against the baseline.

### Success Criteria:

#### Automated Verification:

- `npm run test:mutation -- --force` completes; its totals are copied into `triage.md`
- `triage.md` has a class and a reason for every survived and no-coverage mutant in the JSON report (count of rows equals the report's survived + no-coverage count)
- `git diff --stat` shows no change under `src/`

#### Manual Verification:

- Every `real gap` row names an oracle from the PRD, `protein-rule-sources.md` or an archived rule contract, never "current output"

---

## Phase 3: Taper schedule and ladder pins

Mode: `/10x-tdd`. First red test: "`taperScheduleFor('ozempic', 1)` returns weeks 1–4 at 1 mg,
5–8 at 0.5 mg, 9–12 at 0.25 mg, then a stop row at week 13" (red under the `reverse()` removal or
`<=`→`<` mutant).

### Overview

Pin the FR-010 placeholder schedule and its inputs, which today have no direct test.

### Changes Required:

#### 1. Taper tests

**File**: `src/lib/services/taper.test.ts`

**Intent**: Add tests for every phase-3 gap in `triage.md`. Expected (from the archived contracts):
Ozempic 1 mg → three 4-week rows then stop at week 13; Ozempic 2 mg → four rows, stop at week 17;
Ozempic 0.25 mg → one row, stop at week 5; Mounjaro 15 mg → six rows 15 → 2.5 mg, last row weeks
21–24, stop at week 25; the stop row has `weekStart === weekEnd` and `doseMg: null`. Literal ladder
values per drug (Ozempic `[0.25, 0.5, 1, 2]`, Mounjaro `[2.5, 5, 7.5, 10, 12.5, 15]`, Wegovy
`[0.25, 0.5, 1, 1.7, 2.4]`) and `TAPER_STEP_WEEKS === 4`, written as literals, not read from the
module, with a comment that they are unreviewed placeholders (D8). `parseTaperDrug`: each of the
three drugs maps to itself; `null`, `""` and an unknown name give `null`.

**Contract**: Tests only; `taper.ts` unchanged.

### Success Criteria:

#### Automated Verification:

- `npx vitest related src/lib/services/taper.ts --run` passes
- `npm run test:mutation -- --mutate "src/lib/services/taper.ts"` shows every phase-3 `real gap` mutant killed; `triage.md` rows updated to `killed by <test name>`
- `npm run lint` passes

#### Manual Verification:

- Deliberate break 1: remove `.reverse()` in `taperScheduleFor`; exactly the schedule tests fail; revert
- Deliberate break 2: set `TAPER_STEP_WEEKS = 3`; the step-length and schedule tests fail; revert
- Deliberate break 3: drop `1.7` from the Wegovy ladder; the ladder pin fails; revert

---

## Phase 4: Meal-plan exclusion and phase pins (R5)

Mode: `/10x-tdd`. First red test: "a meal tagged only `vegan` is not returned for a user who
excludes both `vegan` and `gluten_free`" (red under `every → some`).

### Overview

Close the R5 gaps: every exclusion must hold at once (FR-006/FR-008), plus any other mealplan gap
from `triage.md`.

### Changes Required:

#### 1. Meal-plan tests

**File**: `src/lib/services/mealplan.test.ts`

**Intent**: Add a multi-exclusion test per the first red test, in every phase, with and without the
nausea toggle; a meal carrying both tags is kept, a meal carrying one is dropped. Add tests for any
other phase-4 gap rows. Expected values come from FR-006/FR-008 and the archived phase contract
(`cycle-day-meal-plan/plan.md:37-39`, `:53`, `:57`); the 20 g threshold is written as a literal
with a "placeholder" comment.

**Contract**: Tests only; `mealplan.ts` unchanged.

### Success Criteria:

#### Automated Verification:

- `npx vitest related src/lib/services/mealplan.ts --run` passes
- `npm run test:mutation -- --mutate "src/lib/services/mealplan.ts"` shows the `every → some` mutant and every other phase-4 `real gap` killed; `triage.md` updated
- `npm run lint` passes

#### Manual Verification:

- Deliberate break: change `exclusions.every` to `exclusions.some` in `filterMeals`; exactly the multi-exclusion tests fail; revert

---

## Phase 5: Cycle, dose validation and protein pins (R3)

Mode: `/10x-tdd`. First red test: "Wegovy 12 days after a dose on 2026-10-01 is overdue by 5 with
the window closing 2026-10-13" (red when Wegovy's `missedDoseWindowDays` is set to 4).

### Overview

Close the remaining R3 gaps: Wegovy's window as a literal, `DoseFieldsSchema` (D3), the protein
citation labels, and any other phase-5 rows from `triage.md`.

### Changes Required:

#### 1. Cycle tests

**File**: `src/lib/services/cycle.test.ts`

**Intent**: Add the Wegovy literal case (window 5 days, from `drug-aware-cycle-day/plan.md:14`
and the Wegovy SmPC §4.2 linked in `drugs.ts:29`), alongside the existing Ozempic and Mounjaro
literal cases. Add literal cases for any other phase-5 cycle rows.

**Contract**: Tests only.

#### 2. Dose validation tests

**File**: `src/lib/services/doses.test.ts`

**Intent**: Pin `DoseFieldsSchema`: missing or unknown drug → `drug_required`; a non-`YYYY-MM-DD`
date → `date_invalid`; with the clock fixed at `2026-10-05T22:30:00Z`, `2026-10-06` (Warsaw today)
is accepted and `2026-10-07` is rejected with `date_in_future`. Oracle: PRD US-01 AC 1, the error
codes in `src/lib/errors.ts:21-23`, lesson "Use todayInWarsaw".

**Contract**: Tests only; fake timers restored after each test.

#### 3. Protein tests

**File**: `src/lib/services/protein.test.ts`

**Intent**: Pin `PROTEIN_RULE.source.label` and `PROTEIN_RULE.referenceIntake.source.label`
(rendered as citation text at `dashboard.astro:323`, `:336`; lesson "Pin required clinical
disclaimer wording"), with the expected text matching sources 1 and 4 in
`protein-rule-sources.md:9-12`. Add tests for any other phase-5 protein rows.

**Contract**: Tests only.

### Success Criteria:

#### Automated Verification:

- `npx vitest related src/lib/services/cycle.ts src/lib/services/doses.ts src/lib/services/protein.ts --run` passes
- `npm run test:mutation -- --mutate "src/lib/services/{cycle,doses,protein}.ts"` shows every phase-5 `real gap` killed; `triage.md` updated
- `npm run lint` passes

#### Manual Verification:

- Deliberate break 1: set Wegovy `missedDoseWindowDays` to 4 in `drugs.ts`; exactly the Wegovy literal case fails; revert
- Deliberate break 2: change the refine in `DoseFieldsSchema` from `<=` to `<`; exactly the "today is accepted" test fails; revert
- Deliberate break 3: blank `PROTEIN_RULE.source.label`; exactly the label pin fails; revert

---

## Phase 6: Cookbook and CLAUDE.md note

Mode: `/10x-implement`.

### Overview

Record how to run and triage mutation tests, and update the test plan with what this phase found.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Replace "§6.8 Mutation run and triage — TBD" with a cookbook entry: when to run
(before merging a change to a rule in the five services), the command and `--mutate`
narrowing, where reports and the incremental file live, the three triage classes, "oracle from
PRD/sources, never from the function", the deliberate-break step, and that number literals are
not mutated so constants need literal pins. Update §4 Phase 2 status to done, §3 "Mutation" row
(tool, scope, baseline score as a fact, not a target), and the §1 R3/R5 status cells to reflect the
triage result (taper schedule now pinned; ordering covered by smoke). Bump `revision`.

**Contract**: Edits to §1 status cells, §3 Mutation row, §4 Phase 2 row, §6.8. No new sections.

#### 2. CLAUDE.md

**File**: `CLAUDE.md`

**Intent**: One `Commands` bullet for `npm run test:mutation`: ad hoc before merging a change to the
cycle, dose, protein, meal-plan or taper rules; not in CI; act on survivors per
`@context/foundation/test-plan.md` §6.8; no score target.

**Contract**: One bullet (at most 3 lines) under `## Commands`.

### Success Criteria:

#### Automated Verification:

- `npx prettier --check context/foundation/test-plan.md CLAUDE.md` passes
- `grep -n "test:mutation" CLAUDE.md context/foundation/test-plan.md` finds the new bullet and §6.8
- `npm test` and `npm run lint` pass

#### Manual Verification:

- §6.8 can be followed by someone who did not read this change (a reader runs one `--mutate` on a file and classifies one survivor from the text alone)

---

## Testing Strategy

### Unit Tests:

- Only for `real gap` rows, in the existing colocated `*.test.ts` files.
- Expected values written as literals from the cited oracle; never computed by calling the
  function under test or read from the module's own constants.

### Integration Tests:

- None. The latest-dose ordering stays with the existing smoke step (D4).

### Manual Testing Steps:

1. Each gap phase's deliberate breaks, one at a time, reverted after each.
2. Final `npm run test:mutation -- --force` after phase 5; compare totals with the baseline in
   `triage.md`.

## Performance Considerations

Research estimates 200–300 mutants and 1–5 minutes; the baseline replaces both. If a full run takes
longer than 10 minutes, record it and rely on `--mutate` and incremental mode; do not exclude
mutators to speed it up.

## Migration Notes

Not applicable.

## References

- Research: `context/changes/mutation-domain-rules/research.md`
- Test plan: `context/foundation/test-plan.md` (R3, R5, §4 Phase 2, §5, §6.8, §7)
- Oracles: `context/foundation/prd.md` (FR-004, FR-006–FR-009, US-01),
  `context/foundation/protein-rule-sources.md`,
  `context/archive/2026-10-05-drug-aware-cycle-day/plan.md`,
  `context/archive/2026-10-06-cycle-day-meal-plan/plan.md`,
  `context/archive/2026-10-05-therapy-exit-tapering-plan/plan.md`,
  `context/archive/2026-10-05-taper-multi-drug/plan.md`
- Lessons: "Use todayInWarsaw", "Pin required clinical disclaimer wording",
  "List every unverifiable manual row … under NEEDS HUMAN CHECK"

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Stryker setup

#### Automated

- [x] 1.1 `npm ci` succeeds and `npx stryker --version` prints the pinned version — 78c8ba1
- [x] 1.2 `npm run test:mutation -- --dryRunOnly` (or the version's equivalent) passes its initial test run with the Vitest 5 runner — 78c8ba1
- [x] 1.3 `npm run test:mutation -- --mutate "src/lib/services/taper.ts"` completes and reports the `taperScheduleFor` mutants as NoCoverage (proves the scope and the report are real) — 78c8ba1
- [x] 1.4 `npm test`, `npm run lint` and `npx astro check` pass, and `git status` shows no files under `.stryker-tmp/` or `reports/` — 78c8ba1

#### Manual

- [ ] 1.5 `reports/mutation/` HTML report opens in a browser and lists the five files only

### Phase 2: Baseline run and triage

#### Automated

- [x] 2.1 `npm run test:mutation -- --force` completes; its totals are copied into `triage.md` — 083341f
- [x] 2.2 `triage.md` has a class and a reason for every survived and no-coverage mutant in the JSON report (count of rows equals the report's survived + no-coverage count) — 083341f
- [x] 2.3 `git diff --stat` shows no change under `src/` — 083341f

#### Manual

- [x] 2.4 Every `real gap` row names an oracle from the PRD, `protein-rule-sources.md` or an archived rule contract, never "current output" — 083341f

### Phase 3: Taper schedule and ladder pins

> Deferred (follow-up), coordinator decision 2026-11-03: the taper ladder and 4-week step are clinician-unreviewed placeholders and must not be pinned yet. 27 real-gap taper mutants stay open in `triage.md`.

#### Automated

- [ ] 3.1 `npx vitest related src/lib/services/taper.ts --run` passes
- [ ] 3.2 `npm run test:mutation -- --mutate "src/lib/services/taper.ts"` shows every phase-3 `real gap` mutant killed; `triage.md` rows updated to `killed by <test name>`
- [ ] 3.3 `npm run lint` passes

#### Manual

- [ ] 3.4 Deliberate break 1: remove `.reverse()` in `taperScheduleFor`; exactly the schedule tests fail; revert
- [ ] 3.5 Deliberate break 2: set `TAPER_STEP_WEEKS = 3`; the step-length and schedule tests fail; revert
- [ ] 3.6 Deliberate break 3: drop `1.7` from the Wegovy ladder; the ladder pin fails; revert

### Phase 4: Meal-plan exclusion and phase pins (R5)

#### Automated

- [x] 4.1 `npx vitest related src/lib/services/mealplan.ts --run` passes — 883a0c8
- [x] 4.2 `npm run test:mutation -- --mutate "src/lib/services/mealplan.ts"` shows the `every → some` mutant and every other phase-4 `real gap` killed; `triage.md` updated — 883a0c8
- [x] 4.3 `npm run lint` passes — 883a0c8

#### Manual

- [x] 4.4 Deliberate break: change `exclusions.every` to `exclusions.some` in `filterMeals`; exactly the multi-exclusion tests fail; revert — 883a0c8

### Phase 5: Cycle, dose validation and protein pins (R3)

> Deferred (follow-up), coordinator decision 2026-11-03: trimmed for the simplest delivery; `DoseFieldsSchema` moves to the route-error-paths change. Open gaps in `triage.md`: Wegovy window literal, `cycle.ts:20` time zone, two protein citation labels.

#### Automated

- [ ] 5.1 `npx vitest related src/lib/services/cycle.ts src/lib/services/doses.ts src/lib/services/protein.ts --run` passes
- [ ] 5.2 `npm run test:mutation -- --mutate "src/lib/services/{cycle,doses,protein}.ts"` shows every phase-5 `real gap` killed; `triage.md` updated
- [ ] 5.3 `npm run lint` passes

#### Manual

- [ ] 5.4 Deliberate break 1: set Wegovy `missedDoseWindowDays` to 4 in `drugs.ts`; exactly the Wegovy literal case fails; revert
- [ ] 5.5 Deliberate break 2: change the refine in `DoseFieldsSchema` from `<=` to `<`; exactly the "today is accepted" test fails; revert
- [ ] 5.6 Deliberate break 3: blank `PROTEIN_RULE.source.label`; exactly the label pin fails; revert

### Phase 6: Cookbook and CLAUDE.md note

#### Automated

- [x] 6.1 `npx prettier --check context/foundation/test-plan.md CLAUDE.md` passes — 923d43f
- [x] 6.2 `grep -n "test:mutation" CLAUDE.md context/foundation/test-plan.md` finds the new bullet and §6.8 — 923d43f
- [x] 6.3 `npm test` and `npm run lint` pass — 923d43f

#### Manual

- [ ] 6.4 §6.8 can be followed by someone who did not read this change (a reader runs one `--mutate` on a file and classifies one survivor from the text alone)
