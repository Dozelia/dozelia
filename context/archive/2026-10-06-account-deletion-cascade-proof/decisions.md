# Decisions — account-deletion-cascade-proof (unattended run)

- new — Next step after creating the change folder → `/10x-plan account-deletion-cascade-proof` — default; lead asked for plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — two user tables, S-14 harness and CI step already exist; only catalog scope, detector rules, real-path coverage and canaries need deciding.
- plan — Where does the table list come from, and which schemas are scanned? → "⭐ Recommended: `pg_catalog` (pg_constraint/pg_attribute) over schema `public` (Recommended)" — roadmap risk forbids a hard-coded list; `public` is the only app schema (config.toml exposes it; all migrations write there); scanning Supabase-managed schemas (storage, auth) would flag their own tables we do not own.
- plan — What counts as "a new table with a user column has no cascade"? → "⭐ Recommended: three catalog detectors — (a) FK to auth.users(id) without ON DELETE CASCADE, (b) FK into any table already cascade-reachable from auth.users without CASCADE (e.g. a child of profiles), (c) a uuid column named user_id / *_user_id / owner_id with no FK at all (Recommended)" — (a)+(b) are exact; (c) is the only way to catch a user column someone forgot to link; naming heuristic recorded as a limit.
- plan — How is the deletion performed in the test, given the app uses `admin.auth.admin.deleteUser`? → "⭐ Recommended: pgTAP issues `delete from auth.users` (what GoTrue's hard delete does) + make the route's hard delete explicit (`deleteUser(id, false)`) + extend smoke with a real delete through `/api/account/delete` and a CI check that auth.users/profiles end empty (Recommended)" — a soft delete (`shouldSoftDelete=true`) keeps the auth.users row and cascades nothing; the CI empty-table check is the only thing that distinguishes hard from soft delete on the real path.
- plan — How should the "case that must fail" be built? → "⭐ Recommended: in-transaction canary tables (no-cascade FK, unlinked user_id, non-cascading child of profiles, cascaded-but-unseeded table) asserting each detector reports them, plus a seeded no-cascade canary proving deletion is blocked (23503), all rolled back, exact plan(N) (Recommended)" — mirrors S-14's canary pattern; proves detectors are not vacuous.
- plan — Should a catalog-discovered table with no A row seeded fail the behavioural sweep? → yes (precondition assertion) — keeps "A's rows are gone" non-vacuous; a new user table forces the author to seed it in the test. Least-risk option; matches roadmap "catches new tables".
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: DB proof locally green; real deletion path + CI + docs.

NOTE: tapering has no table (roadmap open question 1, Owner: user, Block: no). The test states in its output (pgTAP `diag`) that tapering data is covered only through `doses`.

FOLLOW-UP: S-14 decisions suggested a catalog-wide "every user-linked public table has RLS enabled" guard; the S-15 detectors make that a one-line addition but it is isolation, not deletion — out of scope here.
FOLLOW-UP: `npm run smoke` against a hosted/deployed server will now need `SUPABASE_SERVICE_ROLE_KEY` set on that server (the delete step); fine for CI and local, note for anyone smoke-testing production.
FOLLOW-UP: Supabase Storage objects (if buckets are ever added) are not FK-linked and are not removed by the cascade; no buckets exist today (storage-api is excluded in CI).
FOLLOW-UP: making the CI `smoke` job a required check on master is a branch-protection setting outside the repo (carried from S-14).

- plan-review — Triage F1 (canary assertions cannot pass as written: shared detector function, unseeded sweep lists no-cascade canary) → Fix in plan (cumulative set_eq canaries, seed B before unseeded check) — only fix; applied.
- plan-review — Triage F2 (plan(N) unspecified) → Fix in plan (N = exact count, as S-14) — trivial, applied.
- plan-review — Overall verdict → SOUND after fixes; mode quick (no sub-agent, claims checked directly).

## Implementation (unattended)

- implement — Exec mode for phase 1 → "Implement in this context" — small single-file phase; lead said no pauses (no "(Recommended)" label chosen; subagent overhead not worth it).
- implement — Phase 1 manual confirmation gate → skipped — plan has no manual rows for Phase 1; orchestrator said not to pause between phases.
- implement — Phase 1 deliberate-break check → done via plan row 1.2: committed `public.tmp_no_cascade` made tests 1,4,5,8,14 fail; dropped, back to PASS (41/41).
- implement — Phase 2 local smoke run (rows 2.2, 2.3) → run by the USER by hand, not by the agent (agent could not write `.env`; permission denied) — user reported `npm run smoke` passed all steps incl. sign in again / POST /api/account/delete / sign-in rejected, and `select count(*)` on auth.users, public.profiles, public.doses = 0|0|0 via docker exec. Rows ticked on that reported evidence.
- implement — Phase 2 gates run by agent: test:db 41/41 PASS, lint, astro check 0 errors, npm test 84/84, build complete. No test files changed in Phase 2, so no deliberate-break check.
- implement — Phase 2 manual confirmation gate → skipped per orchestrator; only row 2.5 left for a human.

## NEEDS HUMAN CHECK

- 2.5 — CI run on the PR: `smoke` job green including `test:db`, the smoke deletion steps and the "Database is empty after the smoke account was deleted" step (new `psql "$DB_URL"` step; relies on psql present on ubuntu-latest runner and `DB_URL` from `supabase status -o env`). Not verifiable locally.

## Implementation review (unattended)

- impl-review — How would you like to proceed? → "Triage findings now" — orchestrator asked for triage in this run.
- impl-review — F1 (psql assumed on runner, OBSERVATION) → Record as lesson — same class as rls-isolation-proof impl-review F2; triage rule says record recurring observations.
- impl-review — F1 lesson: approve entry? → Approve — Context and Problem come from the finding; Rule and Applies-to were written to match the existing lessons format.
- impl-review — F1 lesson saved: also apply the fix now? → No — lesson only — no label was recommended; smallest scope; ubuntu-latest ships a PostgreSQL client and the step can only be verified in CI (row 2.5).
- impl-review — F2 (unlinked detector accepts any FK, OBSERVATION) → Skip — class is not recurring.
- impl-review — F3 (doses empty check vacuous, OBSERVATION) → Skip — class is not recurring; the doses cascade is proved in pgTAP.
- impl-review — re-ran test:db 41/41, lint, npm test 84/84, astro check 0 errors, build OK.
