# RLS Isolation Proof — Plan Brief

> Full plan: `context/changes/rls-isolation-proof/plan.md`

## What & Why

Roadmap S-14 (MS-01, MS-03): turn the PRD's top guardrail — one user's health data is never visible to another account — from something the policies are believed to do into something an automated test proves on every change.

## Starting Point

`profiles` and `doses` have RLS with own-row policies (no update policy on `doses`, no delete policy on `profiles`). Nothing tests RLS. CI's `smoke` job already starts a local Supabase.

## Desired End State

`npm run test:db` runs a pgTAP test that creates two real accounts and proves B cannot select, insert-as-A, update or delete A's doses or profile, anon sees nothing, owners still see their own rows, and a deliberately opened policy is detected. CI runs it on every push/PR; a failure fails the job.

## Key Decisions Made

| Decision       | Choice                                                                      | Why (1 sentence)                                                                                      |
| -------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Mechanism      | pgTAP via `supabase test db`                                                | Real Postgres with RLS, rolled-back transaction, no new dependency, can add and undo a policy.        |
| Must-fail case | In-test canary open policy on `doses` + positive controls + exact `plan(N)` | Proves the detector goes red and that "0 rows" or a skipped assertion cannot pass as green.           |
| Attack matrix  | select / insert-as-A / update / delete on both tables + anon select         | Outcome is "read or change"; covers operations without a policy so a future permissive one is caught. |
| CI placement   | Step in existing `smoke` job after `Start local Supabase`                   | Reuses the running stack; smallest change.                                                            |
| Tapering       | Covered only through `doses`, stated in test output                         | No tapering table exists (roadmap Unknown, user to confirm).                                          |

## Scope

**In scope:** pgTAP test file, `test:db` npm script, CI step, one `CLAUDE.md` command line.

**Out of scope:** policy/migration changes, PostgREST-level tests, `meals`, deletion cascade (S-15), catalog-wide RLS guard, branch protection, Admin role.

## Architecture / Approach

One SQL transaction: superuser setup (two `auth.users` rows → trigger-created profiles, one dose each) → per-attack `set local role authenticated` + JWT `sub` claim → `reset role` to read ground truth → canary policy last → `rollback`.

## Phases at a Glance

| Phase                         | What it delivers                      | Key risk                                                          |
| ----------------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| 1. Two-account isolation test | Green pgTAP test locally + npm script | Missing policies affect 0 rows silently — must assert via counts. |
| 2. Run on every change        | CI step + docs                        | CI check not required by branch protection (human FOLLOW-UP).     |

**Prerequisites:** Docker for local Supabase.
**Estimated effort:** ~1 session, 2 phases.

## Open Risks & Assumptions

- "A failure blocks the change" needs the `smoke` check marked required on master — repo setting, human action.
- Tapering-through-`doses` reading still awaits user confirmation (non-blocking).

## Success Criteria (Summary)

- B can't read or change A's doses or profile, proven against a real database on every change.
- Opening a policy makes the test fail.
