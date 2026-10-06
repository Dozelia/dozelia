<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Account Deletion Cascade Proof

- **Plan**: context/changes/account-deletion-cascade-proof/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-06
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Plan adherence: every planned change is present and matches the contract. The pgTAP file has the three detectors, the sweep helpers, the ordered assertions, cumulative `set_eq` canaries and the final `throws_ok '23503'` on B. `plan(19)` equals the 19 assertions. The route calls `deleteUser(user.id, false)`. Smoke has three new steps. CI greps `DB_URL` and runs a post-smoke empty-database step. CLAUDE.md and README are updated. The only change outside the plan is the roadmap S-15 status moving to `in-progress`, which is normal slice bookkeeping.

Automated checks re-run during this review: `npm run test:db` passed (2 files, 41/41, tapering diag present), `npm run lint` was clean, `npm test` passed 84/84, `npx astro check` reported 0 errors and `npm run build` completed. Rows 2.2 and 2.3 (local smoke, empty tables) are based on evidence the user reported, as recorded in decisions.md. The agent did not re-run the smoke (no access to `.env`). Manual row 2.5 (CI smoke job green) is still pending and is listed under NEEDS HUMAN CHECK.

## Findings

### F1 — CI empty-database step relies on psql being preinstalled on the runner

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml:56-62
- **Detail**: The new step calls `psql "$DB_URL"`. Nothing in the job installs psql. It relies on the `ubuntu-latest` image shipping a PostgreSQL client. psql is not on the local machine, so the step cannot be checked before CI (row 2.5). This is the same class as rls-isolation-proof impl-review F2: a CI DB step that depends on tooling the job neither installs nor pins.
- **Fix**: If the runner image ever drops psql, add `sudo apt-get install -y postgresql-client` before the loop, or run the query through the Supabase db container.
- **Decision**: ACCEPTED-AS-RULE: Make CI steps install or pin every tool they call (lesson only, no code change; the class recurs from rls-isolation-proof F2)

### F2 — Unlinked-column detector counts any FK as "linked"

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/database/account_deletion_cascade.test.sql:51-54
- **Detail**: Detector (c) only checks that a user-like column is the referencing column of some FK. A `user_id` that wrongly references a non-user table (e.g. `public.meals(id)`) would pass. Detector (a)+(b) would not see it either, because the target is not cascade-reachable from `auth.users`. In practice this is an unlikely mistake, and the naming heuristic is already a documented limit.
- **Fix**: Require the FK's `confrelid` to be in the cascade-reachable set.
- **Decision**: SKIPPED — observation; class not in lessons.md or another slice review

### F3 — CI empty check on public.doses is vacuous

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: .github/workflows/ci.yml:58
- **Detail**: The smoke flow never logs a dose, so `public.doses` is empty whether or not the cascade works. The meaningful signals are `auth.users` (hard vs soft delete) and `public.profiles` (cascade). The doses cascade is proved by pgTAP.
- **Fix**: Add a dose-logging step to the smoke flow before deletion.
- **Decision**: SKIPPED — observation; class not in lessons.md or another slice review

## Triage summary

- Fixed: none
- Rule: F1 (lesson only) (1)
- Skipped: F2, F3 (2)
- Accepted: none
