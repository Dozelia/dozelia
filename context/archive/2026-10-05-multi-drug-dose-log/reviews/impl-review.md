<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Multi-drug Dose Log

- **Plan**: context/changes/multi-drug-dose-log/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-05
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Evidence

- All five planned files match the plan contracts (migration, `src/lib/drugs.ts`, `src/types.ts`, `src/pages/api/doses.ts`, `src/pages/dashboard.astro`). No unplanned source changes; `/taper` and `cycleDayForDose` untouched as required.
- Local DB: migration `20261005120000` applied; `doses` has only `doses_drug_allowed_values` (`drug = ANY ('ozempic','mounjaro','wegovy')`), so the old `doses_drug_check` name was correct. In a rolled-back transaction, `mounjaro`/`wegovy` inserts succeeded and `foo` was rejected by `doses_drug_allowed_values` (covers manual 1.5).
- Zod schema (zod 4) check: `null` and `"foo"` both yield "Choose your medication"; `"wegovy"` passes (covers the validation logic of manual 1.6; the HTTP redirect itself was not exercised).
- `npm run lint`, `npx astro check` (0 errors, 0 warnings), `npm run build` — all pass.

## Findings

### F1 — Manual verification items still unchecked

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/multi-drug-dose-log/plan.md (Progress 1.5, 1.6, 2.5–2.8)
- **Detail**: All six Manual items are `[ ]`. 1.5 was verified during this review against the local DB, and 1.6's validation logic was verified at schema level. The UI items (2.5–2.8: radio rendering, per-drug display, legacy Ozempic row, keyboard navigation) have no evidence yet.
- **Fix**: Do a short browser pass (plan's Manual Testing Steps 1–5), then tick the boxes.
- **Recommendation**: fix (before merge; ~5 min manual pass).
- **Decision**: PENDING

### F2 — Raw Supabase error message forwarded to the user

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/doses.ts:47
- **Detail**: On insert failure the API redirects with `error.message` (e.g. a constraint-violation string naming `doses_drug_allowed_values`). Pre-existing pattern, not introduced here; zod blocks unknown drugs before the DB, so it is only reachable on unexpected DB errors.
- **Fix**: Map DB errors to a generic "Could not save your dose" message and log the original server-side.
- **Recommendation**: skip (pre-existing, outside slice scope; consider in a hardening change).
- **Decision**: PENDING

### F3 — Drug list duplicated between SQL check and `DRUGS`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: supabase/migrations/20261005120000_widen_doses_drug.sql:6, src/lib/drugs.ts:3
- **Detail**: The allowed values live in both the check constraint and `DRUGS`. Explicitly accepted by the plan ("No Postgres enum or lookup table"), and mirrors the dietary-exclusions pattern. Risk: a future drug added to one side only.
- **Fix**: none now.
- **Recommendation**: lesson — "When widening an allowed-value set, change the SQL check constraint and its TS source of truth (`src/lib/*.ts` tuple + type) in the same change" (applies to plan, implement, impl-review).
- **Decision**: ACCEPTED-AS-RULE: Change SQL check constraints and their TS source together

### F4 — Redundant `dose ?` guard in the cycle-day card

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dashboard.astro:131
- **Detail**: `{dose ? DRUG_LABELS[dose.drug] : null}` sits inside `showPlan`, which already requires `dose !== null`; the ternary is needed only because TS doesn't narrow through `showPlan`. Harmless.
- **Fix**: none needed.
- **Recommendation**: skip.
- **Decision**: PENDING
