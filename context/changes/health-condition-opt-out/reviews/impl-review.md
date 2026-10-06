<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Health-Condition Opt-Out Implementation Plan

- **Plan**: context/changes/health-condition-opt-out/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-10-06
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence

Reviewed by reading code, SQL and tests (no sub-agents: 8 source files, ~150 changed lines). No curl and no servers in this review; runtime evidence for 3.5–3.10 is the implement-phase record in decisions.md (the lead re-verifies runtime).

Plan drift: every planned file is in the diff (migration, `src/types.ts`, `protein.ts`, `protein.test.ts`, `api/profile.ts`, `profile.astro`, `ProfileForm.tsx`, `dashboard.astro`); nothing unplanned in `src/` or `supabase/`. `PROTEIN_GUARD`, `proteinTargetForWeight` and their tests are unchanged.

Decision 3 check (`context/foundation/protein-rule-sources.md`, "Decisions for S-12 and S-13"):

| Requirement                                    | Result | Evidence                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stores no diagnosis                            | PASS   | One `boolean` column; no text, list or table (`supabase/migrations/20261006120000_add_doctor_advised_different_protein.sql`)                                                                                                                                                                             |
| Off by default                                 | PASS   | `not null default false`; `handle_new_user` inserts `(id)` only; `profile.astro` and `dashboard.astro` default to `false` when no row                                                                                                                                                                    |
| Exact label and consent statement shown        | PASS   | `PROTEIN_OPT_OUT.settingLabel` matches decision 3 word for word; `consentStatement` says the answer is stored only to hide the protein goal and can be changed at any time; both rendered from `protein.ts` in `ProfileForm.tsx` (consent linked via `aria-describedby`) and pinned in `protein.test.ts` |
| Cannot be set for another user                 | PASS   | `api/profile.ts` updates `.eq("id", user.id)` from the session; `profiles_update_own` has `using` and `with check (auth.uid() = id)`; no column grants changed                                                                                                                                           |
| Removed with the account                       | PASS   | Column lives on `profiles`, whose `id` FK to `auth.users` is `on delete cascade`; `api/account/delete.ts` deletes the auth user                                                                                                                                                                          |
| Opt-out wins over low-weight guard             | PASS   | `proteinTargetForProfile` checks the flag before delegating; test at 45 kg asserts `doctor_advised`                                                                                                                                                                                                      |
| No goal and no protein-based meal list when on | PASS   | `dashboard.astro:69-72` filters meals only for `kind === "goal"`; goal card, nausea toggle and meal-phase label sit inside the `goal` branch; no other page uses the protein rule (grep)                                                                                                                 |
| Unticking turns it off                         | PASS   | Schema maps absent field (`null`) to `false`; update always writes the column; any other value fails validation                                                                                                                                                                                          |

Automated checks re-run in this review: `npm run lint` 0 errors; `npx astro check` 0 errors / 0 warnings / 0 hints; `npm run build` complete; `npm test` 84/84 passed.

Manual 3.11 and 3.12 (browser) remain unticked and are listed under NEEDS HUMAN CHECK in decisions.md.

## Findings

### F1 — Roadmap S-13 Risk line still describes a fixed condition list

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: context/foundation/roadmap.md (S-13 Risk)
- **Detail**: The Risk line says the allowed conditions are a fixed list kept in sync between DB and app. Decision 3 replaced the list with one boolean, so the line is stale. The roadmap is owned by the orchestrator, not this slice.
- **Fix**: Orchestrator updates the Risk line when it marks S-13 done.
- **Decision**: SKIPPED — observation; class not in lessons.md or another review; recorded as FOLLOW-UP in decisions.md

### F2 — Weight prompt mentions the protein goal when the opt-out is on and weight is unset

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dashboard.astro (showWeightPrompt branch)
- **Detail**: With no weight stored, the dashboard asks for weight "to see your protein goal and meal plan" regardless of the flag. No goal or meal list is shown, so decision 3 holds; the wording is the S-12 carry-over already listed as out of scope in the plan.
- **Fix**: Handle in a later slice (already a FOLLOW-UP in decisions.md).
- **Decision**: SKIPPED — observation; already an existing FOLLOW-UP; class not in lessons.md
