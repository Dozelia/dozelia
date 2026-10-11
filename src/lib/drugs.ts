import type { Drug, DrugCycleRule } from "@/types";

export const DRUGS = ["ozempic", "mounjaro", "wegovy"] as const satisfies readonly Drug[];

export const DRUG_LABELS: Record<Drug, string> = {
  ozempic: "Ozempic",
  mounjaro: "Mounjaro",
  wegovy: "Wegovy",
};

// doseCycleStatus relies on 0 < missedDoseWindowDays < cycleLengthDays.
export const DRUG_CYCLE_RULES: Record<Drug, DrugCycleRule> = {
  ozempic: {
    cycleLengthDays: 7,
    missedDoseWindowDays: 5,
    source: { label: "Ozempic SmPC, punkt 4.2", url: "https://www.medicines.org.uk/emc/product/9750/smpc" },
  },
  mounjaro: {
    cycleLengthDays: 7,
    missedDoseWindowDays: 4,
    source: {
      label: "Mounjaro, amerykańska informacja o leku (DailyMed)",
      url: "https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=d2d7da5d-ad07-4228-955f-cf7e355c8cc0",
    },
  },
  wegovy: {
    cycleLengthDays: 7,
    missedDoseWindowDays: 5,
    source: { label: "Wegovy SmPC, punkt 4.2", url: "https://www.medicines.org.uk/emc/product/102093/smpc" },
  },
};
