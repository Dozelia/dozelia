# Dashboard load step: loader with logged failures — Plan Brief

> Full plan: `context/changes/refactor-opportunities/plan.md`
> Research: `context/changes/refactor-opportunities/research.md`

## What & Why

When one of the dashboard's six reads fails, the page shows "no doses", "set your weight" or an empty plan. Nothing
is logged, so the failure is invisible in Workers Logs. A failed profile read also shows the plan without the
dietary exclusions (R5). A repeat log of the same dose is not the risk: a trigger refuses the same drug and date
(`20261011120000_doses_refuse_duplicate.sql:25`). This plan does C1 from the ranking: the load
step moves into a tested loader, each failure is logged, one alert explains the gap, and the false empty states
disappear.

## Starting Point

`dashboard.astro:56-74` reads profile, latest dose, meals, history, nausea today and latest weight in one
`Promise.all` and keeps only `data`. The fix was deferred twice and never decided. `summary.astro` and
`timeline.astro` already log and flag their failed reads in frontmatter. The test stub cannot yet fail one of two
reads on the same table.

## Desired End State

The page renders exactly as today when every read succeeds. When a read fails, it is logged with its code and one
alert says part of the data could not be loaded. The sections whose data is missing no longer pretend to be empty.
Two fallbacks stay, with the alert above them: the profile weight when the weight log fails (a recorded decision),
and an unticked nausea toggle when the nausea read fails (decided in plan review). A unit test per failed read
proves all of this.

## Key Decisions Made

| Decision              | Choice                                                                    | Why (1 sentence)                                                             | Source   |
| --------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------- |
| Which option          | C1 only                                                                   | The only candidate with a wrong state a user sees; pattern and recipe exist  | Plan     |
| Target shape          | `src/lib/services/` loader taking the client                              | Testable under Vitest, as test-plan §6.6 prescribes                          | Research |
| Failure message       | One alert at the top                                                      | One new sentence; section layout pinned by the hierarchy test stays          | Plan     |
| Sections without data | Hide the misleading empty states; the dose form stays                     | Removes the false "nothing saved"; a same-date repeat log is already refused | Plan     |
| Profile read fails    | Hide the plan as well                                                     | Without the profile the dietary exclusions are unknown (R5)                  | Plan     |
| Weight-log fallback   | Keep; log and alert only                                                  | Recorded decision (protein-target-from-log F1)                               | Research |
| Nausea-today fallback | Keep (unticked, regular plan variant); log and alert only                 | Exception to "no false empty state", accepted in plan review (F2)            | Plan     |
| Inline nausea counts  | Use the existing `loadNauseaCounts`                                       | Identical behaviour, already tested                                          | Plan     |
| Order of work         | Harness → verbatim move + characterization → logs → flags (off) → UI (on) | Test before change; only the last phase changes what a user sees             | Plan     |

## Scope

**In scope:**

- A test-only harness matcher.
- `src/lib/services/dashboard.ts` with tests.
- Dashboard alert and visibility.
- One copy object in `errors.ts`.
- The test-plan R6 / §6.6 records and audit D3.

**Out of scope:**

- C2–C8.
- Per-section messages.
- `/weight` and `/profile` load failures.
- Changing the recorded fallbacks.
- Retry UI.
- Any route, migration or RLS change.

## Architecture / Approach

The page keeps one `Promise.all`, but it now lives in `loadDashboard(supabase, userId, todayIso)`. The loader
returns today's values plus `failed` flags. A pure `dashboardVisibility` helper turns those into `show*` booleans
for the template. The template cannot run under Vitest, so every rule sits in tested code. Every phase is one
revertible commit.

## Phases at a Glance

| Phase                                   | What it delivers                                               | Key risk                                                        |
| --------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------- |
| 1. Harness can fail one read of a table | Per-call matcher on recorded filters + self-test               | Matcher keyed on call order instead of filters                  |
| 2. Verbatim move + characterization     | `loadDashboard` with today's behaviour, pinned per failed read | Stub defaults (`data: []`) pinned instead of real behaviour     |
| 3. Log every failed read                | `console.error` per read with code, asserted                   | Accidentally changing returned values                           |
| 4. Flags and helper, switched off       | `failed` flags + visibility helper, tested, unused by the page | Helper rules drifting from the visibility table                 |
| 5. Switch on the alert and visibility   | Alert, copy, page wiring, R6/D3 records                        | Breaking the section order pinned by `dashboard-hierarchy` test |

**Prerequisites:** a worktree with a local `.dev.vars` (from `npx supabase status -o env`) for the E2E and manual
rows. The dependency-cruiser setup (`.dependency-cruiser.cjs`, `deps:*` scripts) must be committed before phase 1,
or row 2.3 is skipped with a note. The manual failure checks use `revoke select`, because an RLS policy does not
raise an error.
**Estimated effort:** about 2 sessions across 5 small phases.

## Open Risks & Assumptions

- `dashboard.astro` co-changes with half the dose commits, so parallel dashboard work will conflict.
- The manual check needs a temporary policy change on local Supabase. It must be restored with
  `npx supabase db reset` and never run against a hosted project.

## Success Criteria (Summary)

- A failed dashboard read never shows "no doses", "set your weight" or an unfiltered plan, and is visible in logs.
- With every read succeeding, the dashboard is unchanged (E2E green).
- Each of the six failure cases has a unit test that was seen red once.
