export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan" | "gluten_free";

export interface Profile {
  id: string;
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: DietaryExclusion[];
}

export type Drug = "ozempic";

export interface Dose {
  id: string;
  dose_date: string;
}

export interface Meal {
  id: string;
  name: string;
  protein_g: number;
  description: string;
  dietary_tags: DietaryExclusion[];
  nausea_friendly: boolean;
}
