---
date: 2026-11-03T21:38:45+01:00
researcher: Claude (agent, on behalf of lukaszgolojuch)
git_commit: 0783561
branch: test/mutation-domain-rules
repository: Dozelia/dozelia
topic: "Mutation-testing readiness of the cycle, dose, protein, meal-plan and taper rules (test-plan Phase 2, R3/R5)"
tags: [research, testing, mutation, stryker, vitest, cycle, doses, protein, mealplan, taper]
status: complete
last_updated: 2026-11-03
last_updated_by: Claude (agent)
---

# Research: Mutation-testing readiness of the domain rules

**Date**: 2026-11-03T21:38:45+01:00
**Researcher**: Claude (agent, on behalf of lukaszgolojuch)
**Git Commit**: 0783561
**Branch**: test/mutation-domain-rules
**Repository**: Dozelia/dozelia

## Research Question

For test-plan Phase 2 (risks R3, R5): which files and functions carry the cycle-day, dose,
protein-target, meal-plan and taper rules; what their unit tests assert and where the expected
values come from; whether `@stryker-mutator/core` + `@stryker-mutator/vitest-runner` work with this
repo's plain `vitest.config.ts`; expected mutant counts and runtime; and which survived-mutant
classes would be user-visible bugs. No packages were installed and Stryker was not run.

## Summary

- The five services are small (cycle 51, doses 60, protein 91, mealplan 46, taper 37 lines) and
  their five test files hold 107 tests that pass in about 0.4 s (`npx vitest run` on the five files,
  2026-11-03). The test-plan's "466 tests" is the whole suite, not these rules.
- **Three rule functions have no unit test at all**: `taperScheduleFor` and `parseTaperDrug`
  (`src/lib/services/taper.ts:20-37`) and `DoseFieldsSchema` (`src/lib/services/doses.ts:10-16`).
  A grep of `src/**/*.test.ts` for these names returns no hit. Every mutant in them will be
  `NoCoverage`. `taperScheduleFor` is what `/taper` renders (`src/pages/taper.astro:48`);
  `DoseFieldsSchema` is the create/update validation (`src/pages/api/doses.ts:13`,
  `src/pages/api/doses/update.ts:9`).
- **R5's challenged assumption is confirmed by reading the test**: the only exclusion test passes a
  single exclusion (`mealplan.test.ts:66-68`, `["vegan"]`), and the all-tags test uses a meal that
  carries every tag (`mealplan.test.ts:72-78`). Under both inputs `exclusions.every(...)` and
  `exclusions.some(...)` give the same result, so Stryker's `every → some` mutant on
  `mealplan.ts:39` is predicted to survive. That mutant is a real, user-visible bug: a user with
  two exclusions would see meals that satisfy only one of them.
- **Expected values are mostly sourced, with three self-referential spots** where the test reads
  the value from the implementation: the taper round-trip and display loops iterate
  `TAPER_LADDERS_MG` itself (`taper.test.ts:16-34`, so an emptied ladder passes); the cycle
  `describe.each` reads `L` and `W` from `DRUG_CYCLE_RULES` (`cycle.test.ts:16`); and the two
  "after an edit" cases sort with a local `latest` helper written in the test, not the app's
  ordering (`cycle.test.ts:115`, `:136`).
- **Stryker cannot see numeric constant changes.** Its JS/TS mutator set has no number-literal
  mutator (inference from Stryker's documented mutator list: arithmetic, array declaration, arrow
  function, block, boolean, conditional, equality, logical, method expression, object literal,
  optional chaining, regex, string, unary, update, assignment). So `cycleLengthDays: 7`,
  `missedDoseWindowDays`, `gramsPerKg: 1.2`, `minWeightKg: 50`, `minProteinG: 20`,
  `TAPER_STEP_WEEKS = 4` and the ladder numbers are not mutated. Boundaries are still covered
  through operator mutants (`<` ↔ `<=`). Constant-value pinning needs the plan's manual
  deliberate-break steps. Confirm the mutator list against the installed version in phase 1.
- **Tooling compatibility looks fine on paper**: `npm view` (2026-11-03) gives
  `@stryker-mutator/vitest-runner@10.1.1` with peer `vitest >=2.0.0` and `@stryker-mutator/core
10.1.1`, engines `node >=22.0.0`. The repo has Vitest 5.0.3 and Node 22.14.0 (`.nvmrc`). The open
  peer range does not prove the runner was tested against Vitest 5, so a dry run is the phase-1 gate.
  The plain config (`vitest.config.ts:1-12`) is the right shape: no Astro plugin, and the `@` alias
  resolves relative to the config file, so inside Stryker's sandbox copy it points at the sandbox
  `src/` with the mutated files.
- **Mutant estimate** (by reading the sources, not by running): roughly 200–300 mutants across the
  five files, about a third of them `StringLiteral` mutants on pinned Polish wording (killed by the
  existing pin tests). Runtime estimate: 1–5 minutes with `coverageAnalysis: "perTest"` on 12 cores.
  Both numbers must be replaced by the phase-2 baseline.

## Detailed Findings

### Where the rules live

| Rule (PRD)                                           | Function / constant                                                                                   | Location                                     | Caller                                     |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------ |
| Cycle day, state, missed doses (FR-004, Guardrail 2) | `doseCycleStatus`, `addDays`                                                                          | `src/lib/services/cycle.ts:15-51`            | `src/pages/dashboard.astro:116`            |
| Warsaw "today" (lesson)                              | `todayInWarsaw`                                                                                       | `src/lib/services/cycle.ts:19-21`            | dashboard, `doses.ts:15`                   |
| Per-drug cycle length and window                     | `DRUG_CYCLE_RULES` (data, **outside the five files**)                                                 | `src/lib/drugs.ts:12-31`                     | `cycle.ts:24`                              |
| Dose validation (US-01 AC, FR-003)                   | `DoseFieldsSchema` (drug enum, date regex, not-in-future refine)                                      | `src/lib/services/doses.ts:10-16`            | `api/doses.ts:13`, `api/doses/update.ts:9` |
| Which dose is "latest" (Guardrail 2)                 | `latestDoseQuery`, `doseHistoryQuery` (Supabase query builders)                                       | `src/lib/services/doses.ts:20-40`            | dashboard `:69-71`, `taper.astro:27`       |
| History cap                                          | `doseHistoryView`, `DOSE_HISTORY_LIMIT = 52`                                                          | `src/lib/services/doses.ts:30-45`            | dashboard, timeline, summary, shared       |
| Protein goal and guards (FR-009)                     | `proteinGoalForWeight`, `proteinTargetForWeight`, `proteinTargetForProfile`, `PROTEIN_GUARD`          | `src/lib/services/protein.ts:22-77`          | dashboard `:123`, `weights.test.ts:162`    |
| Protein basis line, sources                          | `proteinBasisText`, `PROTEIN_RULE.source*`                                                            | `src/lib/services/protein.ts:7-20`, `:80-91` | dashboard `:149`, `:322-336`               |
| Meal phase by cycle day (FR-006)                     | `mealPhaseForCycleDay`, `MEAL_PHASE_RULES`                                                            | `src/lib/services/mealplan.ts:3-7`, `:25-29` | dashboard `:120`                           |
| Exclusions, nausea, phase filter (FR-006/7/8)        | `filterMeals`                                                                                         | `src/lib/services/mealplan.ts:31-46`         | dashboard `:125`                           |
| Taper schedule (FR-010)                              | `TAPER_LADDERS_MG`, `TAPER_STEP_WEEKS`, `parseTaperDrug`, `parseTaperDose`, `taperScheduleFor`        | `src/lib/services/taper.ts:6-37`             | `src/pages/taper.astro:23-48`              |
| Required disclaimers (lesson)                        | `CYCLE_DISCLAIMER`, `LONG_GAP_WARNING`, `MEAL_PLAN_DISCLAIMER`, `TAPER_DISCLAIMER`, `PROTEIN_*` notes | each service file                            | dashboard, taper                           |

### Where the oracle comes from

The PRD leaves the drug schedules and the taper rule open (`prd.md:182-189`, Open Questions 1 and
2). The concrete rules were decided later, so the oracle for each rule is:

- **Cycle**: `context/archive/2026-10-05-drug-aware-cycle-day/plan.md:14` (7-day cycle; window 5
  days Ozempic/Wegovy, 4 days Mounjaro), `:59-64` (state table, `missedDoses` formula,
  `longGap = missedDoses ≥ 2`, overdue by exactly `W` is still in-window) and `:126` (the exact
  boundary and literal cases). The labels are linked from `src/lib/drugs.ts:16-29`.
- **Meal phase**: `context/archive/2026-10-06-cycle-day-meal-plan/plan.md:37-39` (days 1–2, 3–5,
  6+), `:53` (20 g placeholder, `nausea_friendly` deliberately not a phase rule), `:57` (filters
  compose with AND). The 20 g figure is an unreviewed placeholder (`mealplan.ts:21-24`).
- **Exclusions / nausea**: PRD FR-006, FR-007, FR-008 (`prd.md:104-114`); the rule is that every
  exclusion must be respected (FR-006 "respektujący podstawowe wykluczenia").
- **Protein**: `context/foundation/protein-rule-sources.md:16-19` (1.2 g/kg, never above 2.0 g/kg)
  and `:41-43` (withhold below 50 kg; opt-out withholds), source labels and URLs in the table at
  `:9-12`.
- **Taper**: `context/archive/2026-10-05-therapy-exit-tapering-plan/plan.md:66` (4 weeks per level,
  1-based inclusive ranges, one stop row the week after; example `1 mg → 1–4, 5–8, 9–12, stop 13`)
  and `context/archive/2026-10-05-taper-multi-drug/plan.md:19-22` (Mounjaro 15 mg → 6 rows,
  stop week 25; Ozempic 2 mg → 4 rows, stop week 17). Wegovy ladder: SmPC §4.2 cited at
  `taper.ts:9`. The schedule is a clinician-unconfirmed placeholder (`taper.ts:4`).
- **Dose validation**: PRD US-01 AC 1 (`prd.md:71`, reject a dose without drug or date); "not in
  the future" and the error codes from `src/lib/errors.ts:21-23`.

### What the existing tests assert

- **cycle.test.ts (169 lines)**: the `describe.each(DRUGS)` block (`:15-75`) checks the nine
  boundary points from the archived contract for each drug, but relative to `L`/`W` read from
  `DRUG_CYCLE_RULES` (`:16`). Literal cases (`:77-107`) pin Ozempic W = 5 (d = 12 overdue by 5) and
  Mounjaro W = 4 (d = 12 missed). **No literal case pins Wegovy's window**; a change of Wegovy's
  `missedDoseWindowDays` would keep the `describe.each` green. The DST case (`:97-99`) and the
  future-date clamp (`:101-106`) are literal. The two "after an edit" blocks (`:109-150`) test a
  local sort helper plus `doseCycleStatus`; they do not exercise the app's ordering (that lives in
  `latestDoseQuery`, see below). `todayInWarsaw` has one case (`:152-156`).
- **doses.test.ts (49 lines)**: `doseHistoryView` at 0, 1, 52 and 53 rows (`:13-29`), Polish date
  formatting (`:31-49`). Nothing for `DoseFieldsSchema`, `latestDoseQuery` or `doseHistoryQuery`.
- **protein.test.ts (153 lines)**: pins the 1.2 and 0.83 rates and source URLs (`:13-23`), but
  **not the source labels** that the dashboard renders as the citation text
  (`dashboard.astro:323`, `:336`). Weight→goal table at 50/70/82.5/100/150 kg (`:25-35`), withhold
  at 30/45/49.9 kg (`:63-69`), the 2.0 g/kg cap with a forced 2.5 rate, the floor at 50.3 kg and
  "exactly at the bound is not capped" (`:82-92`), opt-out precedence (`:109-135`), basis text with
  and without year (`:137-152`). Expected values match the sources file, not the implementation.
- **mealplan.test.ts (108 lines)**: phase boundaries at days 1, 2, 3, 5, 6, 7, 8, 15 (`:14-27`), the
  20 g boundary with 19.5 g and 19 g (`:29-49`), nausea composition (`:59-64`), a one-exclusion
  check (`:66-68`) and the never-empty guard (`:71-89`). Disclaimer and labels pinned.
- **taper.test.ts (35 lines)**: the disclaimer pin and `parseTaperDose` round-trip over the ladder
  read from the implementation, plus the comma rejection. Nothing for `taperScheduleFor`,
  `parseTaperDrug`, the ladder values or `TAPER_STEP_WEEKS`.

### Predicted survived / no-coverage mutants and whether a user would notice

These are predictions from reading code; the baseline run decides.

| File:line                     | Mutant (Stryker class)                                                                                                                | Predicted                              | User-visible?                                                              | Likely triage                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `mealplan.ts:39`              | `every` → `some` (MethodExpression)                                                                                                   | survives                               | Yes: two exclusions, meal honours one (R5)                                 | real gap                                                                                                                                 |
| `taper.ts:28-37`              | any mutant in `taperScheduleFor` (`<=`→`<`, `reverse()` removed, `index*4+1` arithmetic, `+1` on stop week, `[...steps, stop]` array) | no coverage                            | Yes: wrong weeks, wrong order, missing start level or stop row on `/taper` | real gap                                                                                                                                 |
| `taper.ts:20-22`              | `parseTaperDrug` `===`→`!==`, `?? null`                                                                                               | no coverage                            | Yes: wrong drug preselected / tampered param accepted                      | real gap                                                                                                                                 |
| `taper.ts:7-10`               | ladder `[...]` → `[]` (ArrayDeclaration)                                                                                              | survives (loops iterate an empty list) | Yes: empty select, no schedule                                             | real gap                                                                                                                                 |
| `doses.ts:14-15`              | regex mutants; refine `<=`→`<` (rejects today's dose); refine → `true` (accepts future date)                                          | no coverage                            | Yes: same-day dose rejected, or future dose logged and clamped to day 1    | real gap (overlaps R8 Phase 4)                                                                                                           |
| `doses.ts:11`                 | `{ error: "drug_required" }` string/object mutants                                                                                    | no coverage                            | Yes, minor: wrong or generic error message                                 | gap, low                                                                                                                                 |
| `doses.ts:24-25`, `:37-38`    | `ascending: false` → `true`, `.order(...)` object literal `{}`                                                                        | no coverage in unit                    | Yes: dashboard follows the oldest dose (R3 core)                           | covered by smoke step "dashboard follows the remaining older dose" (`scripts/smoke.mjs:268-283`), in CI's `smoke` job; unit pin optional |
| `protein.ts:10`, `:16`        | source `label` → `""` (StringLiteral)                                                                                                 | survives                               | Yes: citation link with no text (lesson: pin source wording)               | real gap, low                                                                                                                            |
| `cycle.ts:29`                 | `d < L` → `d <= L`                                                                                                                    | survives                               | No: at `d = L`, `n = 0` gives `k − 1 = 0`                                  | equivalent                                                                                                                               |
| `cycle.ts:25`                 | `Math.max(0, …)` → `Math.min`                                                                                                         | killed by `:101-106`                   | —                                                                          | —                                                                                                                                        |
| `mealplan.ts:4`               | `cycleDay <= 2` → `< 2`, conditional mutants                                                                                          | killed by `:14-27`                     | —                                                                          | —                                                                                                                                        |
| `protein.ts:59`, `:64-65`     | `<`→`<=`, `Math.min`→`Math.max`, `bound < unguarded` → `<=`                                                                           | killed by `:63-92`                     | —                                                                          | —                                                                                                                                        |
| pinned wording constants      | StringLiteral → `""`                                                                                                                  | killed by pin tests                    | —                                                                          | —                                                                                                                                        |
| `doses.ts:48-59` formatting   | `timeZone: "UTC"` → `""` etc.                                                                                                         | likely killed by `:31-49`              | —                                                                          | —                                                                                                                                        |
| `Object.freeze(...)` wrappers | block / call removal if generated                                                                                                     | may survive                            | No                                                                         | not worth pinning / equivalent                                                                                                           |

Not reachable by Stryker at all (number literals): Wegovy window 5, Mounjaro window 4, cycle
length 7, 50 kg, 2.0 g/kg, 20 g, 4 weeks, every ladder value. Of these, only Wegovy's window and the
ladder values / step length have no literal assertion today; the others are pinned literally
(`cycle.test.ts:78-91`, `protein.test.ts:38-41`, `mealplan.test.ts:35-42`).

### Stryker + Vitest runner fit (to confirm in phase 1)

- Versions (registry, 2026-11-03): core and vitest-runner `10.1.1`, peer `vitest >=2.0.0`, engines
  `node >=22.0.0`. Repo: `vitest ^5.0.3` (`package.json`), Node 22.14.0 (`.nvmrc`); this machine
  runs Node 24.10.0.
- Config: `vitest.config.ts` is plain Vitest (`:4` comment explains why Astro's `getViteConfig` is
  avoided) with the `@` alias via `fileURLToPath(new URL("./src", import.meta.url))` (`:7`) and
  `include: ["src/**/*.test.ts"]` (`:10`). Point the runner at it with
  `"vitest": { "configFile": "vitest.config.ts" }`. Because the alias is relative to the config
  file, it follows the sandbox copy. If Stryker's `inPlace` mode were used instead, the alias would
  also work but source files would be mutated in the working tree; the sandbox is the safer default.
- The include pattern also loads 12 `*.repo.test.ts` scanners and `weights.test.ts`. With
  `coverageAnalysis: "perTest"` only tests that cover a mutant run, so the scanners cost only the
  initial dry run. `weights.test.ts` imports `proteinTargetForProfile` (`weights.test.ts:3`) and
  will legitimately help kill protein mutants.
- Ignore files: `eslint.config.js:81` includes `.gitignore`, so gitignoring `.stryker-tmp/` and
  `reports/mutation/` keeps `npm run lint` (and the agent hooks' lint) off them. There is no
  `.prettierignore`; Prettier 3 reads `.gitignore` by default. The Stryker sandbox copies the
  project minus its default ignore patterns; add `ignorePatterns` for `dist`, `.astro`, `.wrangler`,
  `.claude`, `context` and `supabase` to keep the copy small (confirm the default list in phase 1).
- Incremental mode (`"incremental": true`, default file `reports/stryker-incremental.json`) reuses
  results for unchanged code and tests; `--force` re-runs all.
- TypeScript checker (`@stryker-mutator/typescript-checker`) is optional; skipping it means some
  mutants end as runtime errors instead of compile errors, which Stryker still reports as killed or
  errored. Not needed for this scope.

## Code References

- `src/lib/services/cycle.ts:23-51` – `doseCycleStatus` state machine
- `src/lib/drugs.ts:12-31` – per-drug cycle length and missed-dose window
- `src/lib/services/doses.ts:10-16` – `DoseFieldsSchema` (untested)
- `src/lib/services/doses.ts:20-40` – latest/history query ordering (untested in unit, smoke-covered)
- `src/lib/services/protein.ts:58-77` – protein target, guards, opt-out
- `src/lib/services/mealplan.ts:31-46` – `filterMeals` (`every` at `:39`)
- `src/lib/services/taper.ts:28-37` – `taperScheduleFor` (untested)
- `src/lib/services/mealplan.test.ts:66-68` – single-exclusion test
- `src/lib/services/taper.test.ts:16-34` – loops over the implementation's ladder
- `src/lib/services/cycle.test.ts:16`, `:115`, `:136` – values/helpers read from the implementation or the test
- `scripts/smoke.mjs:152-160`, `:268-283` – smoke proof that the dashboard follows the newest remaining dose
- `vitest.config.ts:1-12` – plain Vitest config

## Architecture Insights

- "Clinical figures as data, logic as a pure function" (`cycle-day-meal-plan/plan.md:72`): rules
  are frozen constants plus small pure functions, which is the ideal shape for mutation testing.
- The rule data that decides cycle behaviour sits in `src/lib/drugs.ts`, outside the five services.
  Stryker would only produce object/string mutants there (labels, URLs), so including it adds little;
  its numbers need literal assertions instead.
- The one R3 behaviour that is not a pure function is "which dose is latest". It lives in two
  Supabase query builders and is proven end-to-end by smoke, not by unit tests.

## Historical Context (from prior changes)

- `context/archive/2026-10-05-drug-aware-cycle-day/plan.md:126` – the boundary contract the cycle
  tests implement; supported by the current tests except that Wegovy is only checked relatively.
- `context/archive/2026-10-05-therapy-exit-tapering-plan/plan.md:77`, `:183` – the taper schedule
  was checked "by reasoning or a temporary scratch script — nothing is committed for it". This is
  why `taperScheduleFor` has no test today.
- `context/archive/2026-10-06-cycle-day-meal-plan/plan.md:59` – "a unit test locks that in" for the
  never-empty seed; the lock exists (`mealplan.test.ts:71-89`) but uses a synthetic meal, not the
  seed catalogue.

### Test-plan claims checked

- R3 "assertion strength unknown": partly contradicted. `doseCycleStatus` boundaries are strongly
  pinned (only one predicted equivalent survivor); the weak spots are Wegovy's window (not
  reachable by Stryker) and the latest-dose ordering (smoke-covered, not unit-covered).
- R5 "covered, strength unknown": supported, with a concrete predicted gap (`every → some`).
- R3/R5 do not mention the taper schedule, yet it is the least protected rule in scope (no test).
  FR-010 is not on the risk map; the phase's Delivers column includes taper, so it is in scope.
- §3 "466 tests": not re-counted here; the five in-scope files hold 107.

## Related Research

Not applicable (no earlier research on mutation testing in `context/changes/` or `context/archive/`).

## Open Questions

1. Does `@stryker-mutator/vitest-runner@10.1.1` run cleanly under Vitest 5.0.3? (phase-1 dry run)
2. Actual mutant counts, runtime and survivor list (phase-2 baseline replaces every estimate above).
3. Is Stryker's mutator set as stated (no number literal mutator) in 10.1.1? (check the run's
   mutator summary)
4. Should `DoseFieldsSchema` be pinned here or left to Phase 4 (`route-error-paths`, R8)? Plan
   decision needed.
5. Should the latest-dose ordering get a unit pin with a recording stub, or stay smoke-only?
   Plan decision needed.
