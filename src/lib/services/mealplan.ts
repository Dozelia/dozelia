import type { DietaryExclusion, Meal } from "@/types";

export function cycleDayForDose(doseDate: string, today: Date): number {
  const diffDays = Math.floor((today.getTime() - Date.parse(doseDate)) / 86_400_000);
  return (diffDays % 7) + 1;
}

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
