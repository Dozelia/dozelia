export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan" | "gluten_free";

export interface Profile {
  id: string;
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: DietaryExclusion[];
}
