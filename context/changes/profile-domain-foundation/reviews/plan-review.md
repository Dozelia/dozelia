<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Profile Domain Foundation Implementation Plan

- **Plan**: context/changes/profile-domain-foundation/plan.md
- **Mode**: Deep
- **Date**: 2026-09-24
- **Verdict**: REVISE → SOUND (after triage fixes applied)
- **Findings**: 0 critical, 3 warnings, 0 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | PASS    |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

Grounding: 6/6 paths ✓, 2/2 symbols ✓, brief↔plan ✓

Verified directly: `src/pages/api/auth/signup.ts:12` (signUp call), `scripts/smoke.mjs` (HTTP-only, no DB inspection), `README.md:116` ("no migrations required" claim), `.github/workflows/ci.yml` (smoke job auto-applies migrations via fresh `supabase start`), `astro.config.mjs` env schema (SUPABASE_KEY is the anon key per README's Supabase Configuration section, confirming RLS via `auth.uid()` is meaningful at runtime), no existing `supabase/migrations/`, `src/types.ts`, or `profiles` references anywhere in the repo.

## Findings

### F1 — No backfill for pre-existing auth.users rows

- **Severity**: WARNING
- **Impact**: LOW — fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Migration Notes / Phase 1 migration SQL
- **Detail**: Migration Notes asserted "no existing data to migrate" without verifying it. The trigger only fires on future `auth.users` INSERTs — any pre-existing rows (e.g. from earlier hosted-Supabase testing, plausible given this project's domain-registration/rebrand history) would never get a `profiles` row, and a later S-01/S-02 UPDATE against their profile would silently affect 0 rows.
- **Fix**: Add an idempotent backfill (`insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;`) right after `create table` in the migration; update Migration Notes to describe it.
- **Decision**: FIXED

### F2 — Testing Strategy overstates what `npm run smoke` verifies

- **Severity**: WARNING
- **Impact**: LOW — fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Testing Strategy > Integration Tests
- **Detail**: The plan claimed Phase 1's DB-level checks (RLS, trigger, CHECK constraint) were covered by "reusing the existing npm run smoke local-Supabase setup." `scripts/smoke.mjs` is a pure HTTP black-box script — it never inspects the database. Phase 1's own Success Criteria already specify the correct direct-SQL checks; the Testing Strategy paragraph mischaracterized them.
- **Fix**: Reworded the Integration Tests line to state Phase 1 verification is direct SQL/psql against local Supabase, and that `npm run smoke` remains an unrelated HTTP-level regression check.
- **Decision**: FIXED

### F3 — README's "no migrations required" claim goes stale

- **Severity**: WARNING
- **Impact**: LOW — fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: (missing) — no phase touched `README.md:116`
- **Detail**: `README.md:116` states "No database tables or migrations are required." This becomes false once Phase 1 lands. Low functional risk (`supabase start` / CI auto-apply migrations on fresh bootstrap), but the doc would go stale for new contributors following "Getting Started."
- **Fix**: Added a Phase 1 sub-step (`#### 2. README update`) updating `README.md:116`, plus a matching Success Criteria bullet and Progress row (1.7).
- **Decision**: FIXED
