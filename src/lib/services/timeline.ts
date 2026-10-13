import type { Dose, Drug } from "@/types";
import type { WeightHistoryRow } from "@/lib/services/weights";

export interface TimelineDay {
  date: string;
  doses: { id: string; drug: Drug }[];
  weightKg: number | null;
  nausea: boolean;
}

interface TimelineInput {
  doses: Pick<Dose, "id" | "drug" | "dose_date">[];
  dosesTruncated: boolean;
  weights: WeightHistoryRow[];
  weightsTruncated: boolean;
  nauseaDays: string[];
  nauseaTruncated: boolean;
}

// Inputs are newest first, so the last row of a list is its oldest shown date.
// A cut-off list may be missing older rows (or the rest of a date), so days on or before the latest
// of the oldest shown dates of the cut-off lists are dropped: a kept day is complete for every kind.
export function buildTimeline(input: TimelineInput): { days: TimelineDay[]; since: string | null } {
  const cuts: string[] = [];
  const oldestOf = (dates: string[], truncated: boolean) => {
    const oldest = dates.at(-1);
    if (truncated && oldest) cuts.push(oldest);
  };
  oldestOf(
    input.doses.map((dose) => dose.dose_date),
    input.dosesTruncated,
  );
  oldestOf(
    input.weights.map((entry) => entry.entry_date),
    input.weightsTruncated,
  );
  oldestOf(input.nauseaDays, input.nauseaTruncated);
  const since = cuts.length > 0 ? cuts.reduce((a, b) => (a > b ? a : b)) : null;

  const byDate = new Map<string, TimelineDay>();
  const day = (date: string): TimelineDay => {
    let found = byDate.get(date);
    if (!found) {
      found = { date, doses: [], weightKg: null, nausea: false };
      byDate.set(date, found);
    }
    return found;
  };
  for (const dose of input.doses) day(dose.dose_date).doses.push({ id: dose.id, drug: dose.drug });
  for (const entry of input.weights) day(entry.entry_date).weightKg = entry.weight_kg;
  for (const date of input.nauseaDays) day(date).nausea = true;

  const days = [...byDate.values()]
    .filter((d) => since === null || d.date > since)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { days, since };
}
