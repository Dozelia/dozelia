# Protein target follows the logged weight — Plan Brief

> Full plan: `context/changes/protein-target-from-log/plan.md`

## What & Why

The daily protein target should follow the weight the user actually logs, not a one-time profile field (roadmap S-37, MS-01, FR-009). Limits stay exactly as they are.

## Starting Point

`dashboard.astro` reads `profiles.weight` and passes it to `proteinTargetForProfile`. S-36 added `weight_entries` and left the source of truth open.

## Desired End State

The target is computed from the newest log entry (by date); users with no entries see no change. The weight line shows the entry date when it comes from the log. Edits and deletes of entries are reflected on the next load.

## Key Decisions Made

| Decision        | Choice                                                                          | Why                                                                |
| --------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Source of truth | Latest log entry wins; profile weight only as fallback; never copied either way | Matches the roadmap outcome; nothing stored, nothing to drift      |
| "Latest"        | Newest `entry_date` (unique per date, no future dates)                          | No tiebreak; a backfilled old entry cannot override a newer weight |
| Limits          | Not edited (50 kg floor, 2.0 g/kg cap, opt-out)                                 | Clinical thresholds; only the weight input changes                 |
| Visibility      | Entry date shown next to the weight when from the log                           | Explains why a profile edit may not change the target              |
| Dashboard edits | 3 narrow regions: data fetch, effective-weight assignment, rule-text line       | Keeps conflicts with S-39 minimal                                  |

## Scope

**In scope:** `effectiveWeight`, `latestWeightQuery`, `proteinBasisText`, tests, 3 dashboard regions.

**Out of scope:** protein rule/guard edits, migrations, profile form, `/weight` page, meal plan logic.

## Architecture / Approach

Pure helper in `weights.ts` picks log vs profile weight; dashboard feeds it to the unchanged `proteinTargetForProfile`.

## Phases at a Glance

| Phase                | What it delivers                                          | Key risk                                                  |
| -------------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| 1. Helpers and tests | Resolver, basis text, guard boundary tests on log weights | Accidentally touching limits (guarded by unchanged tests) |
| 2. Dashboard wiring  | 3-region dashboard edit                                   | Merge overlap with S-39                                   |

**Prerequisites:** S-36 merged (done).
**Estimated effort:** ~1 session, 2 phases.

## Open Risks & Assumptions

- Where the `weight_entries` migration is not applied in production, the dashboard falls back to the profile weight.
- Browser-only visual check stays for a human.

## Success Criteria (Summary)

- Latest entry drives the target; 49.9 kg latest hides it; no-entry users unchanged.
- Existing guard tests green and unmodified.
