# Protein rule with its source — Plan Brief

> Full plan: `context/changes/protein-rule-sourced/plan.md`

## What & Why

Roadmap S-10 (MS-01, FR-009): the user sees their daily protein target together with the rule that produced it and a source for that rule, instead of an unexplained number. A sourced number implies clinical backing, so the app must also say plainly that the rule is general guidance from published sources and has not been reviewed by a dietitian.

## Starting Point

`proteinGoalForWeight` in `src/lib/services/mealplan.ts:3-5` multiplies weight by an uncommented `1.2`; the dashboard shows only "Today's protein goal: Ng". The source check in `context/foundation/protein-rule-sources.md` confirmed 1.2 g/kg against the 2025 joint advisory and recorded the Polish RDA (0.83 g/kg).

## Desired End State

The dashboard's protein card shows the unchanged goal, "1.2 g of protein per kg of your body weight", a link to the joint advisory, the Polish RDA (0.83 g/kg) as context with its link, a note that the app uses actual rather than adjusted body weight, and "general guidance from published sources … not been reviewed by a dietitian". The rule, its source and the RDA live only in `src/lib/services/protein.ts`.

## Key Decisions Made

| Decision             | Choice                                                                           | Why (1 sentence)                                                          | Source       |
| -------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------ |
| Rule value           | 1.2 g/kg, `Math.round`, unchanged                                                | Lead constraint and sources file: the number does not change.             | Roadmap/lead |
| Where the rule lives | New `src/lib/services/protein.ts` with `PROTEIN_RULE` + `proteinGoalForWeight`   | One reviewed place S-12 can import and add guards next to.                | Plan         |
| Source shape         | `{ label, url }`                                                                 | Same shape as `DrugCycleRule.source` in `src/lib/drugs.ts`.               | Plan         |
| UI content           | Rule, source link, RDA context link, adjusted-weight note, unreviewed disclaimer | Every statement comes from `protein-rule-sources.md`; no invented figure. | Plan/lead    |
| Figures shown        | Only 1.2 and 0.83 g/kg                                                           | Lead listed only these; the 2.0 g/kg bound belongs to S-12.               | Lead         |
| Template values      | Read from `PROTEIN_RULE`, never hard-coded                                       | Keeps the number and its source from drifting between code and UI.        | Plan         |

## Scope

**In scope:**

- New protein rule module with tests pinning value and sources
- Removing the old definition from `mealplan.ts`
- Rule, sources and disclaimer on the dashboard protein card

**Out of scope:**

- Height, adjusted body weight or any new profile field
- Caps, low-weight thresholds, condition-based withholding (S-12, S-13)
- Meal-phase placeholder rule and S-11 notice wording
- Migrations or API changes

## Architecture / Approach

`protein.ts` exports data (`PROTEIN_RULE`: g/kg, source, RDA context) and the pure goal function. `dashboard.astro` imports both and renders text from the data. S-12 will later add guard logic beside the rule in the same module.

## Phases at a Glance

| Phase                     | What it delivers                                      | Key risk                                         |
| ------------------------- | ----------------------------------------------------- | ------------------------------------------------ |
| 1. Protein rule module    | Single source of truth + tests; no visible change     | Accidentally changing the goal value or rounding |
| 2. Dashboard rule display | Rule, sources, RDA context and disclaimer on the card | Wording implying clinical backing                |

**Prerequisites:** none (S-10 has no prerequisites); local Supabase for curl checks.
**Estimated effort:** ~1 short session across 2 phases.

## Open Risks & Assumptions

- The rule is not dietitian-reviewed; the UI says so, and a dietitian should confirm before the app presents it as more than general information.
- Using actual weight can overstate the need for heavier users; disclosed in the UI, fixed only if S-12 brings height in scope.
- Source URLs may move; tests pin them so a change is deliberate.

## Success Criteria (Summary)

- A user with a weight sees the same protein goal as before, with the rule and a working source link beside it.
- The card says the rule is general guidance from published sources and has not been reviewed by a dietitian.
- The rule and its source exist in exactly one module.
