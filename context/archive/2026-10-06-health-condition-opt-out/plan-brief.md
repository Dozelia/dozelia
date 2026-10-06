# Health-Condition Opt-Out — Plan Brief

> Full plan: `context/changes/health-condition-opt-out/plan.md`

## What & Why

Roadmap slice S-13 (MS-03). Some users have a condition, such as kidney disease, for which the general 1.2 g/kg protein rule is wrong (KDIGO 2024 sets a different target for CKD). Following decision 3 in `context/foundation/protein-rule-sources.md`, the user can say with one yes/no setting that their doctor advised a different protein intake; the app then withholds the protein goal and the protein-based meal list and refers them to their doctor or dietitian. The decision is the orchestrator's on the user's delegation, not clinician- or lawyer-reviewed.

## Starting Point

S-12 added a `ProteinTarget` result type (`goal | withheld { reason: "low_weight", message }`) in `src/lib/services/protein.ts`, and the dashboard already renders any withheld result as one message box with no goal, nausea toggle or meal list. `profiles` has weight, goal weight and dietary exclusions, row-level RLS (own row only), and is deleted by FK cascade when the account is deleted.

## Desired End State

`/profile` shows an unticked checkbox "My doctor has advised a different protein intake (for example because of kidney disease)" with the statement "We store this answer only to hide the protein goal. You can change it at any time." next to it. When ticked and saved, the dashboard shows the S-11 notice and "You told us your doctor has advised a different protein intake, so we do not show a protein goal or protein-based meal suggestions. Please follow the advice of your doctor or dietitian about how much protein is right for you." instead of the protein card and meals. Unticking restores the S-12 behaviour.

## Key Decisions Made

| Decision          | Choice                                                                                                                               | Why (1 sentence)                                                                                  | Source            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ----------------- |
| What is stored    | One boolean, no diagnosis, no condition list, off by default                                                                         | Data minimisation for special-category health data                                                | Decision 3 / lead |
| Label and consent | Label verbatim; consent says stored only to hide the goal, changeable any time                                                       | Fixed by the lead                                                                                 | Decision 3 / lead |
| Column            | `doctor_advised_different_protein boolean not null default false`                                                                    | Names the user's statement, not a diagnosis; default keeps existing rows and signup trigger valid | Plan              |
| Logic shape       | Widen `ProteinWithheldReason` with `"doctor_advised"`; new `proteinTargetForProfile` delegates to unchanged `proteinTargetForWeight` | One result type and one dashboard branch, S-12 guard untouched                                    | Lead / Plan       |
| Precedence        | Opt-out wins over low weight                                                                                                         | Explicit user statement is the more specific referral                                             | Plan              |
| Wording           | Three exported constants in `protein.ts`, apostrophe-free, pinned in tests                                                           | Lessons rule; byte-exact curl checks                                                              | Lessons / Plan    |
| RLS and deletion  | Unchanged; verified by SQL and an account-deletion run                                                                               | Row-level policies and FK cascade already cover a new column                                      | Lead / Plan       |

## Scope

**In scope:**

- Additive migration and `Profile` type field
- Second withheld reason, constants and composing function with unit tests
- Profile checkbox + consent statement, API persistence, dashboard wiring
- SQL/curl verification of RLS, deletion and both dashboard states

**Out of scope:**

- Diagnosis, condition list, new tables, CKD targets
- Changes to the S-12 guard, RLS policies or account deletion code
- Privacy-policy / data-protection text (human follow-up), PRD changes

## Architecture / Approach

Column on `profiles` → read by `profile.astro` and `dashboard.astro` → `proteinTargetForProfile` returns `withheld/doctor_advised` when the flag is on, otherwise delegates to the S-12 `proteinTargetForWeight` → the existing dashboard withheld branch renders the message. `/api/profile` treats a missing checkbox field as `false` and always writes the column.

## Phases at a Glance

| Phase                                          | What it delivers                                              | Key risk                                                        |
| ---------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| 1. Additive migration and profile type         | Boolean column, default false; RLS/cascade verified by SQL    | Forgetting the default breaks the signup trigger                |
| 2. Doctor-advised reason in the protein module | Widened reason, pinned wording, composing function + tests    | Accidentally editing S-12 tests or signature                    |
| 3. Profile setting and dashboard wiring        | Checkbox + consent, API persistence, dashboard withheld state | Unticked checkbox not written → setting can never be turned off |

**Prerequisites:** S-12 merged (done); local Supabase via Docker for SQL/curl checks.
**Estimated effort:** ~1 session across 3 small phases.

## Open Risks & Assumptions

- Not reviewed by a clinician or lawyer; a privacy notice / data-protection assessment is a human follow-up (decision 4).
- Message and consent wording beyond the fixed label are agent-drafted from decision 3, stating only the decided behaviour.
- Browser-only checks (layout, keyboard) need a human.

## Success Criteria (Summary)

- A user can turn the setting on and off on `/profile`, and only their own row changes.
- With it on, the dashboard never shows a protein goal or meal list and refers to a doctor or dietitian; with it off, S-12 behaviour is unchanged.
- Deleting the account removes the setting.
