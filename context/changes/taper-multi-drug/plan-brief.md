# Taper Schedule for Each Drug — Plan Brief

> Full plan: `context/changes/taper-multi-drug/plan.md`

## What & Why

Roadmap slice S-08 (FR-010): `/taper` shows the step-down schedule on the correct dose ladder for Ozempic, Mounjaro or Wegovy instead of assuming Ozempic. S-06 made all three drugs loggable, so the exit plan has to match the drug the user is actually on.

## Starting Point

`src/lib/services/taper.ts` holds one Ozempic ladder (0.25 / 0.5 / 1 / 2 mg) with a 4-week placeholder step. `/taper` asks only for an Ozempic dose. S-06 added `Drug`, `DRUGS` and `DRUG_LABELS`, and stores `doses.drug`. Dose strength is still not stored.

## Desired End State

A user whose latest dose is Mounjaro opens `/taper` and finds Mounjaro preselected with doses 15 → 2.5 mg. Picking 15 mg shows six 4-week steps and "From week 25: Stop". The user can switch to another drug. Ozempic output is unchanged. An invalid or mismatched drug/dose shows no schedule and no error.

## Key Decisions Made

| Decision        | Choice                                                                     | Why (1 sentence)                                                                      | Source |
| --------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------ |
| Drug source     | Prefill from the latest logged dose; URL `drug` overrides; none if no dose | Right by default, but still works with no dose logged or after a drug switch          | Plan   |
| Ladder location | `TAPER_LADDERS_MG: Record<Drug, …>` in `taper.ts`                          | Avoids a merge conflict with S-07 running in parallel; the compiler forces every drug | Plan   |
| Wegovy figures  | Re-verify against the SmPC in Phase 1, then ship with a source comment     | Clears the roadmap unknown; no unverified dose levels go live                         | Plan   |
| Step rule       | Keep the 4-week placeholder for all drugs                                  | Still an unconfirmed rule; changing it is out of scope                                | Plan   |
| Testing         | lint + `astro check` + build + manual pass                                 | Matches the project's established gate; there is no test runner                       | Plan   |
| Stale dose      | Validate the dose against the resolved drug's ladder only                  | A dose left over from a drug switch shows nothing rather than a wrong schedule        | Plan   |

## Scope

**In scope:** per-drug ladders and parsers, generic mg type, Wegovy verification, latest-dose drug prefill, drug + dose GET form, drug-neutral copy.

**Out of scope:** step-rule changes, stored dose strength, schema changes, S-07 cycle-day rules, moving the ladders into `drugs.ts`, a test runner, client JS.

## Architecture / Approach

The page stays server-rendered. It resolves the drug in this order: a valid `?drug=`, then the latest dose's drug (one RLS-scoped query, same pattern as the dashboard), then none. The dose is parsed against that drug's ladder, and `taperScheduleFor(drug, mg)` builds the rows with the existing week arithmetic.

## Phases at a Glance

| Phase                           | What it delivers                                                      | Key risk                                  |
| ------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- |
| 1. Per-drug ladders and service | Verified Wegovy ladder, `TAPER_LADDERS_MG`, drug-aware parsers, types | Wegovy label differs from roadmap figures |
| 2. Drug-aware /taper page       | Drug prefill + override, two-field form, drug-neutral copy            | Drug precedence wrong → user can't switch |

**Prerequisites:** S-06 done (it is).
**Estimated effort:** ~1 short session across 2 phases.

## Open Risks & Assumptions

- The 4-week step-down is still an unconfirmed placeholder. It ships behind the existing not-medical-advice notice.
- S-07 may later want the ladders next to its cycle rule table. Moving them is a one-file change.
- Old `/taper?dose=…` links without `drug` show no schedule for non-Ozempic users until they pick a dose on their own ladder.

## Success Criteria (Summary)

- Each of the three drugs shows its own step-down ladder, ending with a stop row.
- The user's logged drug is preselected and can be changed. Invalid input never errors.
- `astro check`, lint and build pass, and the Ozempic output is unchanged.
