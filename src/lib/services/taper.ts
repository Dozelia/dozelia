import { DRUGS } from "@/lib/drugs";
import type { Drug, TaperStep } from "@/types";

// Placeholder rule (FR-010): not clinically validated. Replace here once a clinician confirms the real schedule.
// Ladders are ascending dose levels per drug.
export const TAPER_LADDERS_MG: Record<Drug, readonly number[]> = {
  ozempic: [0.25, 0.5, 1, 2],
  mounjaro: [2.5, 5, 7.5, 10, 12.5, 15],
  // Wegovy SmPC §4.2 (https://www.medicines.org.uk/emc/product/102093/smpc): escalation 0.25/0.5/1/1.7, maintenance 2.4. The optional 7.2 mg level is excluded until verified.
  wegovy: [0.25, 0.5, 1, 1.7, 2.4],
};
export const TAPER_STEP_WEEKS = 4;

// Required placeholder-schedule notice. Rendered by taper.astro and pinned in taper.test.ts.
export const TAPER_DISCLAIMER = Object.freeze({
  heading: "Tylko informacyjnie — to nie jest porada medyczna.",
  body: "To przykładowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek.",
});

export function parseTaperDrug(raw: string | null): Drug | null {
  return DRUGS.find((drug) => drug === raw) ?? null;
}

export function parseTaperDose(drug: Drug, raw: string | null): number | null {
  return TAPER_LADDERS_MG[drug].find((dose) => String(dose) === raw) ?? null;
}

export function taperScheduleFor(drug: Drug, startMg: number): TaperStep[] {
  const levels = TAPER_LADDERS_MG[drug].filter((dose) => dose <= startMg).reverse();
  const steps: TaperStep[] = levels.map((doseMg, index) => ({
    weekStart: index * TAPER_STEP_WEEKS + 1,
    weekEnd: (index + 1) * TAPER_STEP_WEEKS,
    doseMg,
  }));
  const stopWeek = levels.length * TAPER_STEP_WEEKS + 1;
  return [...steps, { weekStart: stopWeek, weekEnd: stopWeek, doseMg: null }];
}
