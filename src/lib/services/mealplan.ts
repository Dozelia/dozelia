import type { DietaryExclusion, Meal, MealPhase } from "@/types";

export function mealPhaseForCycleDay(cycleDay: number): MealPhase {
  if (cycleDay <= 2) return "post_injection";
  if (cycleDay <= 5) return "mid_cycle";
  return "pre_next_dose";
}

export const MEAL_PHASE_LABELS: Record<MealPhase, { label: string; days: string }> = {
  post_injection: { label: "Po wstrzyknięciu", days: "dni 1–2" },
  mid_cycle: { label: "Środek cyklu", days: "dni 3–5" },
  pre_next_dose: { label: "Przed kolejną dawką", days: "dni 6–7+" },
};

// Required meal-plan notice (roadmap FR). Rendered by dashboard.astro and pinned in mealplan.test.ts.
export const MEAL_PLAN_DISCLAIMER = Object.freeze({
  heading: "Tylko informacyjnie — to nie jest porada medyczna.",
  body: "Ten plan posiłków nie zastępuje porady dietetyka ani lekarza. Propozycje posiłków według fazy cyklu mają charakter ogólny i nie zostały zweryfikowane przez dietetyka. Stosuj się do zaleceń lekarza, który przepisał lek, oraz dietetyka.",
});

// UNREVIEWED PLACEHOLDER — NOT DIETITIAN-VERIFIED. The 20 g threshold has no clinical or dietetic
// source; it only makes "higher-protein choices after the injection" concrete with existing meal
// properties. Have a dietitian review it before presenting it as guidance; this table is the only
// place to change it.
const MEAL_PHASE_RULES: Record<MealPhase, { nauseaFriendlyOnly: boolean; minProteinG: number | null }> = {
  post_injection: { nauseaFriendlyOnly: false, minProteinG: 20 },
  mid_cycle: { nauseaFriendlyOnly: false, minProteinG: 20 },
  pre_next_dose: { nauseaFriendlyOnly: false, minProteinG: null },
};

export function filterMeals(
  meals: Meal[],
  exclusions: DietaryExclusion[],
  nauseaToday: boolean,
  phase: MealPhase,
): Meal[] {
  const rule = MEAL_PHASE_RULES[phase];
  return meals.filter((meal) => {
    const satisfiesExclusions = exclusions.every((exclusion) => meal.dietary_tags.includes(exclusion));
    const satisfiesNausea = !nauseaToday || meal.nausea_friendly;
    const satisfiesPhase =
      (!rule.nauseaFriendlyOnly || meal.nausea_friendly) &&
      (rule.minProteinG === null || meal.protein_g >= rule.minProteinG);
    return satisfiesExclusions && satisfiesNausea && satisfiesPhase;
  });
}
