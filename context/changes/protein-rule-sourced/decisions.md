# Decisions — protein-rule-sourced (unattended run)

- plan — Does the complexity assessment (LOW, 3 questions) match expectations? → "⭐ Recommended: 3 questions (Recommended)" — the rule, its value and its source are settled by `context/foundation/protein-rule-sources.md` and the lead's constraints; only code placement and UI wording remain.
- plan — Where should the rule and its source live in code? → "⭐ Recommended: New `src/lib/services/protein.ts` holding the rule constant (g/kg + source + RDA context) and `proteinGoalForWeight` (Recommended)" — one reviewed place S-12 can import and add guards next to; mirrors the `DRUG_CYCLE_RULES` `{ label, url }` source pattern in `src/lib/drugs.ts`; the meal-phase placeholder rule stays in `mealplan.ts`.
- plan — What should the UI say next to the goal? → "⭐ Recommended: Rule line + source link + Polish RDA context + 'general guidance, not reviewed by a dietitian' + adjusted-weight limitation (Recommended)" — every figure comes from protein-rule-sources.md (1.2 g/kg, 0.83 g/kg); the limitation sentence is lifted from the same file's "Known limitation" and adds no figure. The 1.2–1.6 / 2.0 range figures are deliberately not shown (lead listed only 1.2 and 0.83; 2.0 belongs to S-12).
- plan — How should the RDA context be shown? → "⭐ Recommended: One sentence 'For comparison, the Polish adult RDA is 0.83 g/kg' with a link to NIZP PZH-PIB (Recommended)" — lead asked for the RDA as context; a link keeps it verifiable like the main rule.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two small phases: rule module + tests, then dashboard UI.

FOLLOW-UP: `src/lib/services/mealplan.ts` placeholder `MEAL_PHASE_RULES` (20 g per meal) is still unsourced — already tracked as roadmap Open Question 4; not touched here.

## plan-review

- plan-review — F1 curl whitespace check → FIXED in plan.md — avoids false failure on Prettier-wrapped sentences.
- plan-review — F2 adjusted-weight wording → ACCEPTED — lifted from protein-rule-sources.md Known limitation; no figure added.
