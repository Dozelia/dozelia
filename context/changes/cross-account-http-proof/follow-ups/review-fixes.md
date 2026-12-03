# Follow-ups from the implementation review — cross-account-http-proof

Source: `../reviews/impl-review.md` (2026-12-03).

## F4 — Pin the tools the CI `smoke` job calls

- **Where:** `.github/workflows/ci.yml`, `smoke` job: the "Start production preview" readiness loop (`curl`) and "Database is empty after the smoke accounts were deleted" (`psql "$DB_URL"`).
- **Why:** these rely on binaries preinstalled on the runner image. This breaks the lesson "Make CI steps install or pin every tool they call", which names `psql` as a past incident (account-deletion-cascade-proof F1). The problem predates this change, and the plan explicitly deferred it.
- **Suggested change:** run the empty-DB loop through the database container the job already starts, so the image is pinned through the locked Supabase CLI: `docker exec supabase_db_<project> psql -U postgres -tAc "select count(*) from $t"`, with the container name taken from `supabase status` or the project id in `supabase/config.toml`. For the readiness loop, use a Node one-liner with `fetch` instead of `curl` (Node is pinned by `setup-node`).
- **Proof:** run a throwaway PR with one table left non-empty. The step must go red.
