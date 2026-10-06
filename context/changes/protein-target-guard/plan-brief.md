# Protein Target Guard — Plan Brief

> Full plan: `context/changes/protein-target-guard/plan.md`

## What & Why

Roadmap slice S-12 (MS-03, FR-009). The dashboard turns any stored weight into a protein goal with no guard. Following the decisions already recorded in `context/foundation/protein-rule-sources.md` ("Decisions for S-12 and S-13"), the app must withhold the goal below 50 kg with a plain doctor-or-dietitian message, and never show a goal above 2.0 g per kg of body weight. These are orchestrator decisions on the user's delegation, not clinician-reviewed.

## Starting Point

`src/lib/services/protein.ts` holds the sourced 1.2 g/kg rule (S-10) and `proteinGoalForWeight`. `src/pages/dashboard.astro` renders the S-11 notice, the S-10 protein card and the meal list whenever a dose and weight exist. Profile weight is validated to 30–300 kg.

## Desired End State

At 50 kg or more the dashboard is exactly as today. Below 50 kg the user sees the S-11 notice and a message to talk to their doctor or dietitian, with no protein goal, no nausea toggle and no meal list; the cycle card and dose forms stay. Thresholds and wording are pinned in unit tests.

## Key Decisions Made

| Decision         | Choice                                                                                   | Why (1 sentence)                                                           | Source                         |
| ---------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| Low-weight guard | Withhold below 50 kg; 50 kg exactly gets a goal                                          | Decision 1; "below 50 kg" excludes 50                                      | protein-rule-sources.md        |
| Upper bound      | Goal ≤ 2.0 g/kg, using `floor(weight × 2.0)`                                             | Decision 2; `round` could exceed the bound for one-decimal weights         | protein-rule-sources.md / Plan |
| Placement        | `PROTEIN_GUARD` constant + `proteinTargetForWeight` in `protein.ts`                      | Lead constraint; thresholds sit next to the rule so they cannot drift      | Lead                           |
| Result type      | `{ kind: "goal", grams, capped } \| { kind: "withheld", reason: "low_weight", message }` | S-13 adds a second `reason` without changing the dashboard branch          | Plan                           |
| Withheld layout  | Keep S-11 notice; message box replaces card; hide nausea toggle, phase label, meal list  | No protein-based list (decision 1); S-11 notice is required in every state | Plan                           |
| Wording          | Exported constants, pinned in `protein.test.ts`                                          | lessons.md: pin required clinical wording                                  | Lessons                        |
| Testing the cap  | Optional `gramsPerKg` parameter; tests pass 2.5 g/kg                                     | The live 1.2 g/kg rule never reaches the cap                               | Plan                           |

## Scope

**In scope:** guard constants, result type and function in `protein.ts`; unit tests; dashboard branch for withheld/capped.

**Out of scope:** height/BMI, migrations, new profile fields, condition opt-out (S-13), changes to the S-10 rule display or S-11 notice, the 20 g per-meal placeholder, `goal_weight`, profile-page warnings.

## Architecture / Approach

Pure function in the rule module returns a discriminated result; `dashboard.astro` switches on `kind`. Meals are filtered only for `kind === "goal"`.

## Phases at a Glance

| Phase                                      | What it delivers                                                  | Key risk                                 |
| ------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------- |
| 1. Guard and result type in protein module | `PROTEIN_GUARD`, `ProteinTarget`, `proteinTargetForWeight`, tests | Off-by-one at 50 kg; cap rounding        |
| 2. Dashboard renders the guarded target    | Withheld branch and cap note on the dashboard                     | Accidentally changing the ≥ 50 kg output |

**Prerequisites:** S-10 merged (done). Local Supabase for curl checks.
**Estimated effort:** ~1 short session, 2 phases.

## Open Risks & Assumptions

- 50 kg is a heuristic; it wrongly withholds for very short adults (safe, reversible failure — decision 1).
- Message wording is new UI text; it states only the decided behaviour and the referral, no clinical figure beyond 50 kg / 2.0 g/kg.
- Not reviewed by a dietitian, clinician or lawyer.

## Success Criteria (Summary)

- A 45 kg user sees no protein number and no meal list, and is told to talk to their doctor or dietitian.
- A 50 kg user sees the same 60 g goal, card and meal list as before.
- Thresholds and wording fail a unit test if changed.
