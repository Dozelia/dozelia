<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Drug-aware cycle day

- **Plan**: context/changes/drug-aware-cycle-day/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-05
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

Automated checks re-run: `npm test` (33 pass), `npm run lint`, `npx astro check` (0 errors), `npm run build`, `grep cycleDayForDose src` (empty) — all pass. `npm run smoke` not run (needs a running server and local Supabase).

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Findings

### F1 — Manual verification items unchecked; Wegovy SmPC check unevidenced

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — clinical figure; a human must confirm
- **Dimension**: Success Criteria
- **Location**: plan.md Progress 1.6, 1.7, 2.5–2.12; roadmap.md M-2 note
- **Detail**: The roadmap now states the Wegovy 5-day window was "verified against the primary SmPC", but Progress 1.6 is unchecked and nothing in the diff evidences the check. Dashboard manual scenarios and the smoke run are also pending.
- **Fix**: Human confirms the Wegovy SmPC 4.2 value and the source URLs, then runs the manual dashboard scenarios and `npm run smoke`, and ticks the boxes before merge.
- **Recommendation**: fix (human action, not a code change)
- **Decision**: ACCEPTED — risk accepted; user verifies manual checks (Wegovy SmPC, dashboard scenarios, smoke) before PR merge

### F2 — Slice status wording inconsistent in roadmap

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Scope Discipline
- **Location**: context/foundation/roadmap.md (S-07 table row says `in-progress`, S-07 detail says `planning`)
- **Detail**: The two status fields disagree.
- **Fix**: Align both once the slice is archived.
- **Recommendation**: fix (at archive time)
- **Decision**: PENDING

### F3 — vitest config deviates from plan's preferred approach

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Plan Adherence
- **Location**: vitest.config.ts:4
- **Detail**: Plan preferred `getViteConfig`; it allowed a plain-config fallback and the commented fallback was used because the Cloudflare plugin breaks the runner. Matches the plan's contingency.
- **Fix**: None.
- **Recommendation**: skip
- **Decision**: SKIPPED

### F4 — "Today" must come from todayInWarsaw, not new Date()

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW
- **Dimension**: Pattern Consistency
- **Location**: src/lib/services/cycle.ts:10
- **Detail**: The old UTC "today" was off by one for Polish users near midnight. Future date logic (e.g. S-09) could reintroduce it.
- **Fix**: Record a lesson: derive calendar "today" only via `todayInWarsaw`.
- **Recommendation**: lesson
- **Decision**: ACCEPTED-AS-RULE: Use todayInWarsaw for every calendar "today"
