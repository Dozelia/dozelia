# Account Deletion Cascade Proof — Plan Brief

> Full plan: `context/changes/account-deletion-cascade-proof/plan.md`

## What & Why

Roadmap S-15 (MS-02, MS-03): users must be able to rely on account deletion removing their data from every table that holds user data. Today nothing tests it, and a hard-coded table list would go stale the first time someone adds a table — exactly the case the milestone is about. The proof must read the table list from the database catalog, check the other account's rows survive, and fail CI when a new user table has no cascade.

## Starting Point

`profiles` and `doses` both cascade from `auth.users`; `meals` has no user column. The route `src/pages/api/account/delete.ts` calls `admin.auth.admin.deleteUser(user.id)`, which relies on the implicit hard-delete default (a soft delete would cascade nothing). S-14 left a pgTAP two-account harness (`rls_isolation.test.sql`), `npm run test:db`, and a `test:db` step in CI's `smoke` job.

## Desired End State

A second pgTAP file discovers user tables from the catalog, fails on any non-cascading or unlinked user column, deletes account A the way GoTrue does and proves A has zero rows everywhere while B keeps theirs, with canaries proving each check can go red. In CI, the smoke test deletes its account through the real route, and a follow-up step proves the database ended empty (only a hard delete achieves that).

## Key Decisions Made

| Decision               | Choice                                                                                                                             | Why (1 sentence)                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Source of table list   | `pg_catalog` FKs over schema `public`                                                                                              | Roadmap forbids a hard-coded list; `public` is the only app schema.                     |
| "No cascade" detectors | Direct FK to auth.users w/o CASCADE; FK into a cascade-reachable table w/o CASCADE; unlinked `user_id`/`*_user_id`/`owner_id` uuid | Covers direct, transitive and forgotten-link tables.                                    |
| How deletion is done   | `delete from auth.users` in pgTAP (GoTrue hard-delete SQL)                                                                         | Faithful DB-side equivalent of `deleteUser(id)`.                                        |
| Real route coverage    | Explicit `deleteUser(id, false)` + smoke deletes via route + CI asserts auth.users/profiles/doses empty                            | Only the empty-table check distinguishes hard from soft delete on the real path.        |
| Must-fail cases        | In-transaction canary tables for each detector + seeded no-cascade canary blocking deletion (23503)                                | Mirrors S-14; proves detectors are not vacuous.                                         |
| Unseeded user table    | Fails the precondition assertion                                                                                                   | Keeps the "A's rows are gone" sweep non-vacuous; forces seeding new tables in the test. |

## Scope

**In scope:** new pgTAP file; explicit hard-delete argument in the route; smoke deletion steps; CI empty-database step; CLAUDE.md/README command docs.

**Out of scope:** migrations; Supabase-managed schemas; behavioural sweep of grandchild tables (structurally covered); production testing; Storage cleanup; RLS-on-new-tables guard; UI changes.

## Architecture / Approach

Detector functions created inside the rolled-back pgTAP transaction return offending `table(.column)` names; real assertions expect empty, canaries expect their own name. A dynamic sweep over catalog-discovered `(table, column)` pairs counts each account's rows before and after the delete. The CI smoke job then covers the HTTP route → admin API → `auth.users` delete → cascade chain end to end.

## Phases at a Glance

| Phase                              | What it delivers                                         | Key risk                                                               |
| ---------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| 1. Catalog-driven cascade proof    | `account_deletion_cascade.test.sql`, green with canaries | Ordering: a seeded no-cascade canary would block the real A deletion.  |
| 2. Real deletion path in CI + docs | Explicit hard delete, smoke deletion, empty-DB CI check  | Smoke now needs the service-role key on the server (fine in CI/local). |

**Prerequisites:** S-14 merged (done); Docker + `npx supabase start` locally.
**Estimated effort:** ~1 session across 2 small phases.

## Open Risks & Assumptions

- Detector (c) is a naming heuristic: a user column named e.g. `account` with no FK would slip through; recorded as a limit.
- Tapering has no table (roadmap open question 1); the test says so in its own output.
- Proof runs against local Supabase only; production schema could differ (roadmap open question 2).

## Success Criteria (Summary)

- `npm run test:db` fails whenever a user-linked table lacks a cascade, and proves A's data is gone while B's survives.
- CI proves the real delete route leaves no user, profile or dose rows behind.
