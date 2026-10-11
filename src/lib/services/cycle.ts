import { DRUG_CYCLE_RULES } from "@/lib/drugs";
import type { Dose, DoseCycleStatus } from "@/types";

const MS_PER_DAY = 86_400_000;

// Required cycle-status notice and long-gap warning. Rendered by dashboard.astro and pinned in cycle.test.ts.
export const CYCLE_DISCLAIMER = Object.freeze({
  heading: "Tylko informacyjnie — to nie jest porada medyczna.",
  body: "Postępuj zgodnie z zaleceniami lekarza, który przepisał lek.",
});

export const LONG_GAP_WARNING =
  "Pominięto kilka dawek. Skonsultuj się z lekarzem przed wznowieniem — dawka może wymagać dostosowania.";

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function todayInWarsaw(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(now);
}

export function doseCycleStatus(dose: Pick<Dose, "drug" | "dose_date">, todayIso: string): DoseCycleStatus {
  const { cycleLengthDays: L, missedDoseWindowDays: W } = DRUG_CYCLE_RULES[dose.drug];
  const d = Math.max(0, Math.round((Date.parse(todayIso) - Date.parse(dose.dose_date)) / MS_PER_DAY));
  const k = Math.floor(d / L);
  const n = d - k * L;
  const scheduled = addDays(dose.dose_date, k * L);
  const missedDoses = d < L ? 0 : n > W ? k : k - 1;

  const base = {
    cycleDay: d + 1,
    daysSinceDose: d,
    cycleLengthDays: L,
    missedDoses,
    longGap: missedDoses >= 2,
  };

  if (d < L) return { ...base, state: "on_track", nextDoseDue: addDays(dose.dose_date, L) };
  if (n === 0) return { ...base, state: "due_today", nextDoseDue: todayIso };
  if (n <= W) {
    return {
      ...base,
      state: "overdue",
      nextDoseDue: scheduled,
      overdueByDays: n,
      windowClosesOn: addDays(scheduled, W),
    };
  }
  return { ...base, state: "missed", nextDoseDue: addDays(scheduled, L), missedDoseDate: scheduled };
}
