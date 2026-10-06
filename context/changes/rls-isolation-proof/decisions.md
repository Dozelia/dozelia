# Decisions — rls-isolation-proof (unattended run)

- new — Next step after creating the change folder → `/10x-plan rls-isolation-proof` — default; lead asked for plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — two tables, existing policies, CI already starts local Supabase; only test mechanism, negative control, CI placement and attack matrix need deciding.
- plan — Which mechanism should prove isolation? → "⭐ Recommended: pgTAP via `supabase test db` (Recommended)" — runs inside real Postgres with RLS on, as the `authenticated` role with per-user JWT claims, in a rolled-back transaction; the only way to add a deliberately open policy and undo it without touching the schema; no new npm dependency (Supabase CLI already a devDependency). Vitest + supabase-js rejected: cannot create/undo a policy over REST without adding a Postgres client dependency.
- plan — How should the "case that must fail" be built? → "⭐ Recommended: in-test canary policy on `doses` inside the test transaction, plus positive controls and an exact pgTAP plan count (Recommended)" — proves the same assertion that guards B→A would go red if a policy were opened; positive controls (owner sees own rows) stop a vacuous 0-rows pass; `plan(N)` fails if any assertion is skipped.
- plan — Where should the test run in CI? → "⭐ Recommended: a step in the existing `smoke` job right after `Start local Supabase` (Recommended)" — reuses the running stack (smallest change, existing pattern); a failure fails the job, which fails the PR check.
- plan — Which operations should B attempt against A's rows? → "⭐ Recommended: select, insert-as-A, update, delete on both tables, plus anon select (Recommended)" — roadmap outcome is "read or change"; covers every operation even where no policy exists (doses update, profiles delete) so a future permissive policy is caught.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two small phases: test locally green, then CI + docs.

NOTE: tapering has no table (roadmap Unknown, Owner: user, Block: no). The test states in its own output (pgTAP `diag`) that tapering is covered only through `doses`. Not resolved here; user confirmation still open.

FOLLOW-UP: making the CI `smoke` job a _required_ status check on master is a GitHub branch-protection setting outside the repo — human must confirm/enable it so "a failure blocks the change" (MS-03) is enforced, not just reported.
FOLLOW-UP: a catalog-wide guard ("every public table with a column referencing auth.users has RLS enabled") would catch new user tables for isolation too; S-15 owns the catalog-driven check for cascades — consider extending there.
FOLLOW-UP: if an Admin role is ever built (roadmap open question 5), it must be added to this isolation test.

## plan-review

- plan-review — Triage F1 (canary covers only doses select) → Fix in plan — add profiles select + doses update canaries; safest, in scope of roadmap risk.
- plan-review — Triage F2 (proof is local-only) → Fix in plan — documented limit in NOT-doing list.
- plan-review — How to proceed after report → Triage findings (auto) — unattended; report saved to reviews/plan-review.md.

## implement

- implement — Phase exec mode (delegate vs in-context) → in context — unattended, small change; no subagent needed.
- implement — Commit message and dirty paths (pre-existing roadmap.md edit) → approve as proposed; roadmap.md included (lead asked for the status change in the commit).
- implement — Single commit for both phases → chosen — both small, lead asked for one commit on the branch.
- 1.4 verified: created committed policy `tmp_open_doses` (select, authenticated, using true) on public.doses via `docker exec supabase_db_dozelia psql`; `npm run test:db` -> Result: FAIL, failed tests 5 "B cannot select A doses", 10, 16; dropped policy -> Result: PASS; no tmp_/rls_isolation policies left in pg_policies.
- 1.5 verified: `npm run test:db` output contains "# Tapering has no table: its isolation is covered only through doses."
- Gates: test:db PASS (22/22), npm test 84 passed, lint 0 errors (after `npx astro sync` generated types; errors before were missing generated types), astro check 0 errors, build OK, prettier OK.

NEEDS HUMAN CHECK: 2.3 CI run on the PR shows the `test:db` step green (cannot be verified locally; branch not pushed).
FOLLOW-UP: CI uses `npm run test:db` (devDependency CLI) while the job installs a global `supabase` CLI at `latest`; versions may differ — harmless but worth knowing if the pg_prove image pull flakes (it needed retries locally).

## impl-review

- impl-review — How to proceed after report (no option marked Recommended) → Triage findings now — lead asked for triage with an explicit rule; report saved to reviews/impl-review.md.
- impl-review — F1 (positive controls check counts, not identity; WARNING/LOW) → Fix now — lead rule: fix WARNING with LOW impact; verified that a temporary open profiles select policy fails tests 1, 9, 15 and that the run returns to 22/22 PASS once it is dropped.
- impl-review — F2 (CI DB step depends on pg_prove image pull / unpinned CLI; OBSERVATION) → Skip — class not in lessons.md or another slice review; already a FOLLOW-UP above.
- impl-review — Gates after fix: test:db PASS 22/22; lint, astro check, build, npm test re-run before commit (see commit).
