<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: RLS Isolation Proof

- **Plan**: context/changes/rls-isolation-proof/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-06
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 1 observation

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Success criteria: `npm run test:db` PASS (22/22, tapering diag printed); `grep -n "npm run test:db" .github/workflows/ci.yml` → line 44; prettier check on ci.yml, CLAUDE.md, package.json passes. Manual 1.4 has recorded evidence in decisions.md (open policy → FAIL on tests 5/10/16, dropped → PASS). Manual 2.3 (CI run on the PR) is still pending and correctly left unticked.

Scope note: the `context/foundation/roadmap.md` edit (S-14 `ready` → `in-progress`) is outside the plan's file list, but decisions.md records that the lead asked for it. Benign, not a finding.

## Findings

### F1 — Positive controls check row counts, not row identity

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: supabase/tests/database/rls_isolation.test.sql:62-63, 81-83
- **Detail**: The plan says that A and B each see exactly their own profile and dose. The test at line 81 filters by `id = A`, so the label "(and only it)" is never checked: A could also see B's profile and the test would still pass. Lines 62, 63 and 83 count rows without filtering, but a count of 1 does not show which row was returned.
- **Fix**: Compare `array_agg(id)` / `array_agg(user_id)` from an unfiltered select with the single expected id, so each control shows that the caller sees exactly its own row. `plan(22)` stays the same.
- **Decision**: FIXED — positive controls now compare `array_agg(id|user_id)` to the single expected id; verified: a temporary open profiles select policy now fails tests 1, 9, 15 (test 15 would previously have passed), dropped → 22/22 PASS

### F2 — CI DB step depends on the pg_prove image pull and an unpinned CLI

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml:44
- **Detail**: `npm run test:db` uses the devDependency CLI (`supabase ^2.23.4`). The stack is started by `supabase/setup-cli` at `latest`, and `supabase test db` pulls a pg_prove container. Locally, that pull needed retries. A flaky pull would turn the smoke job red with no real RLS failure. This is already recorded as a FOLLOW-UP in decisions.md.
- **Fix**: If flakes show up in CI, pin the setup-cli version to the devDependency and add a retry around the step.
- **Decision**: SKIPPED — observation; class not in lessons.md or another slice review; already tracked as FOLLOW-UP in decisions.md

## Triage summary

- Fixed: F1 (1)
- Skipped: F2 (1)
