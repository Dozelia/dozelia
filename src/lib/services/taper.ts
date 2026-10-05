import type { OzempicDoseMg, TaperStep } from "@/types";

// Placeholder rule (FR-010): not clinically validated. Replace here once a clinician confirms the real schedule.
export const TAPER_DOSE_LADDER_MG: readonly OzempicDoseMg[] = [0.25, 0.5, 1, 2];
export const TAPER_STEP_WEEKS = 4;

export function parseTaperDose(raw: string | null): OzempicDoseMg | null {
  return TAPER_DOSE_LADDER_MG.find((dose) => String(dose) === raw) ?? null;
}

export function taperScheduleFor(startMg: OzempicDoseMg): TaperStep[] {
  const levels = TAPER_DOSE_LADDER_MG.filter((dose) => dose <= startMg).reverse();
  const steps: TaperStep[] = levels.map((doseMg, index) => ({
    weekStart: index * TAPER_STEP_WEEKS + 1,
    weekEnd: (index + 1) * TAPER_STEP_WEEKS,
    doseMg,
  }));
  const stopWeek = levels.length * TAPER_STEP_WEEKS + 1;
  return [...steps, { weekStart: stopWeek, weekEnd: stopWeek, doseMg: null }];
}
