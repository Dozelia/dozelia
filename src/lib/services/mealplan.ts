import type { DietaryExclusion, Meal } from "@/types";

export function proteinGoalForWeight(weightKg: number): number {
  return Math.round(weightKg * 1.2);
}

export function filterMeals(meals: Meal[], exclusions: DietaryExclusion[], nauseaToday: boolean): Meal[] {
  return meals.filter((meal) => {
    const satisfiesExclusions = exclusions.every((exclusion) => meal.dietary_tags.includes(exclusion));
    const satisfiesNausea = !nauseaToday || meal.nausea_friendly;
    return satisfiesExclusions && satisfiesNausea;
  });
}
