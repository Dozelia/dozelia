import type { Drug } from "@/types";

export const DRUGS = ["ozempic", "mounjaro", "wegovy"] as const satisfies readonly Drug[];

export const DRUG_LABELS: Record<Drug, string> = {
  ozempic: "Ozempic",
  mounjaro: "Mounjaro",
  wegovy: "Wegovy",
};
