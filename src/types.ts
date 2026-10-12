export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan" | "gluten_free";

export interface Profile {
  id: string;
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: DietaryExclusion[];
  doctor_advised_different_protein: boolean;
}

export type Drug = "ozempic" | "mounjaro" | "wegovy";

export interface Dose {
  id: string;
  drug: Drug;
  dose_date: string;
}

export interface DrugCycleRule {
  cycleLengthDays: number;
  missedDoseWindowDays: number;
  source: { label: string; url: string };
}

interface DoseCycleStatusBase {
  cycleDay: number;
  daysSinceDose: number;
  cycleLengthDays: number;
  nextDoseDue: string;
  missedDoses: number;
  longGap: boolean;
}

export type DoseCycleStatus =
  | (DoseCycleStatusBase & { state: "on_track" })
  | (DoseCycleStatusBase & { state: "due_today" })
  | (DoseCycleStatusBase & { state: "overdue"; overdueByDays: number; windowClosesOn: string })
  | (DoseCycleStatusBase & { state: "missed"; missedDoseDate: string });

export interface Meal {
  id: string;
  name: string;
  protein_g: number;
  description: string;
  dietary_tags: DietaryExclusion[];
  nausea_friendly: boolean;
}

export type MealPhase = "post_injection" | "mid_cycle" | "pre_next_dose";

export interface TaperStep {
  weekStart: number;
  weekEnd: number;
  doseMg: number | null;
}

export interface WeightEntry {
  id: string;
  entry_date: string;
  weight_kg: number;
}
