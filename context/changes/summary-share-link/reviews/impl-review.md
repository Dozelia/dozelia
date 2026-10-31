<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Time-limited share link for the summary

- **Plan**: context/changes/summary-share-link/plan.md
- **Scope**: Full plan (Phases 1–4 of 4)
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-10-16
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

Evidence: every changed file (21 outside `context/`) is in the plan; `npm run lint`, `npm test` (362), `npx astro check` (0 errors) re-run clean at review time; pgTAP (161), build and smoke passed at the end of implementation (decisions.md). Rows 3.5 and 3.6 are unticked and listed under NEEDS HUMAN CHECK — nothing was ticked without evidence.

## Findings

### F1 — Expired share rows are never deleted

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: supabase/migrations/20261015120000_create_summary_shares.sql
- **Detail**: Expired rows stay until the account is deleted (no delete policy, no cleanup job). They hold only a hash and dates, so the exposure is nil; the table grows by one row per created link.
- **Fix**: Handle with S-45 (listing/revoking) or a later cleanup; no change now.
- **Decision**: SKIPPED — outside S-44 scope ("What We're NOT Doing"); revisit with S-45.

### F2 — Link creation is not rate-limited or capped

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/summary/share.astro
- **Detail**: A signed-in user can create unlimited links. Owner-only and authenticated, so the risk is storage only. Already recorded as a FOLLOW-UP in decisions.md.
- **Fix**: Add a per-account cap or limiter together with S-45.
- **Decision**: ACCEPTED — consciously out of scope; recorded as FOLLOW-UP.

### F3 — Labels "Link działa do" and "Link ważny do" differ

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/errors.ts (SHARE_COPY.expiryLabel, SHARED_SUMMARY_COPY.expiryLabel)
- **Detail**: Owner and doctor pages word the expiry label differently.
- **Fix**: Harmonize during the native-speaker read (row 3.6).
- **Decision**: SKIPPED — copy is pending a human read anyway; recorded as FOLLOW-UP in decisions.md.
