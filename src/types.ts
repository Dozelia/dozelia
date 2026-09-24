export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan";

export interface Profile {
  id: string;
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: DietaryExclusion[];
}
