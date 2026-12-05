# Mutation-test the domain rules — Plan Brief

> Full plan: `context/changes/mutation-domain-rules/plan.md`
> Research: `context/changes/mutation-domain-rules/research.md`

## What & Why

Test-plan Phase 2 (R3, R5): show that the unit tests for the cycle-day, dose, protein-target,
meal-plan and taper rules actually fail when those rules break. "466 green tests" says nothing
about whether an assertion would notice a changed `<=` or a dropped exclusion. Stryker answers that
per mutant; we act only on survivors a user would notice.

## Starting Point

The five services carry 107 unit tests with mostly sourced expected values. Research found three
untested rule functions (`taperScheduleFor`, `parseTaperDrug`, `DoseFieldsSchema`), a
single-exclusion meal filter test (R5's exact weak spot), taper loops that read the implementation's
own ladder, Wegovy's window checked only relatively, and unpinned protein citation labels.

## Desired End State

`npm run test:mutation` runs ad hoc on the five services. A `triage.md` classifies every survivor.
Each real gap has a sourced assertion that was seen red under a deliberate break and kills its
mutant on re-run. Test-plan §6.8 and a short `CLAUDE.md` note tell the next person how to run and
triage.

## Key Decisions Made

| Decision           | Choice                                                     | Why (1 sentence)                                                              | Source   |
| ------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------- | -------- |
| Where it runs      | Ad hoc only; no CI, hook or score threshold                | Minutes per run; test-plan §5/§7 say signal, not gate                         | Task     |
| Mutate scope       | The five services; `drugs.ts` excluded                     | Stryker would only mutate labels there; its numbers get literal pins          | Plan     |
| Triage first       | Full baseline + triage before any test                     | Gap phases work from evidence, not from research predictions                  | Task     |
| Oracle             | PRD, `protein-rule-sources.md`, archived rule contracts    | A value copied from the function cannot catch the function being wrong        | Task     |
| `DoseFieldsSchema` | Pin drug, format and Warsaw today/tomorrow here            | It is in a scoped file and decides whether a same-day dose saves (R3)         | Plan     |
| Latest-dose order  | Not worth pinning in unit; smoke covers it                 | `scripts/smoke.mjs:269` already fails if the dashboard follows the wrong dose | Research |
| Equivalent mutants | Recorded in `triage.md`, no `// Stryker disable` in source | Keeps production code untouched                                               | Plan     |
| Reports            | `reports/mutation/`, gitignored, incremental file local    | Ad hoc tool; nothing to share between machines yet                            | Plan     |
| Versions           | Exact pins, core and vitest-runner 10.1.1                  | Peer range `vitest >=2` is open; pin what was proven                          | Research |
| Placeholders       | Pin today's taper ladder, 4-week step, 20 g as literals    | Changing a placeholder should be a deliberate, visible test edit              | Plan     |

All "Plan" rows were taken on the user's behalf (Recommended option); alternatives are in plan.md.

## Scope

**In scope:** Stryker setup; baseline and triage; tests for real gaps in the five services;
literal pins for constants Stryker cannot mutate; test-plan §6.8/§4/§3/§1 updates; one CLAUDE.md
bullet.

**Out of scope:** CI or hook integration; score thresholds; other files; production rule changes
(a bug found becomes a FOLLOW-UP); query-ordering unit tests; other zod schemas (Phase 4, R8).

## Architecture / Approach

`stryker.config.json` → Vitest runner → existing `vitest.config.ts` (plain, `@` alias follows the
sandbox) → `perTest` coverage → HTML/JSON in `reports/mutation/`. Triage lives in the change folder.
Each gap phase: sourced test → hand-applied mutant turns exactly it red → revert → scoped Stryker
re-run shows it killed.

## Phases at a Glance

| Phase                             | What it delivers                                      | Key risk                                | Mode           |
| --------------------------------- | ----------------------------------------------------- | --------------------------------------- | -------------- |
| 1. Stryker setup                  | Config, script, ignores, proven runner                | Vitest 5 untested by the runner         | /10x-implement |
| 2. Baseline run and triage        | `triage.md` with every survivor classified            | Misclassifying a real gap as equivalent | /10x-implement |
| 3. Taper schedule and ladder pins | `taperScheduleFor`, `parseTaperDrug`, ladder literals | Pinning an unreviewed placeholder       | /10x-tdd       |
| 4. Meal-plan exclusion pins (R5)  | Multi-exclusion tests                                 | Few; smallest phase                     | /10x-tdd       |
| 5. Cycle, dose, protein pins (R3) | Wegovy literal, `DoseFieldsSchema`, citation labels   | Clock handling in schema tests          | /10x-tdd       |
| 6. Cookbook and CLAUDE.md note    | §6.8, statuses, one CLAUDE.md bullet                  | Note grows beyond a bullet              | /10x-implement |

**Prerequisites:** Node 22 (`.nvmrc`); network for `npm install`; test-plan Phase 1 hooks in place.
**Estimated effort:** ~2–3 sessions across 6 phases.

## Open Risks & Assumptions

- The vitest runner 10.1.1 may not support Vitest 5.0.3; phase 1 stops and asks rather than
  downgrading.
- Mutant counts (200–300) and runtime (1–5 min) are estimates from reading code.
- Taper and 20 g values are clinician-unreviewed placeholders; the pins protect today's decision,
  not clinical correctness.

## Success Criteria (Summary)

- A user with two dietary exclusions, a Wegovy user on day 12, or a user opening `/taper` cannot
  get a wrong result without a unit test going red.
- Every survivor in the final report has a recorded reason.
