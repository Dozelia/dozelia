import { z } from "zod";
import { DRUGS, DRUG_LABELS } from "@/lib/drugs";
import { todayInWarsaw } from "@/lib/services/cycle";
import type { createClient } from "@/lib/supabase";
import type { Dose } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

// Shared by the create route, the update route and (via the same rules) the S-27 trigger.
export const DoseFieldsSchema = z.object({
  drug: z.enum(DRUGS, { error: "drug_required" }),
  dose_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid")
    .refine((value) => value <= todayInWarsaw(new Date()), "date_in_future"),
});

// The dose the dashboard shows: latest by date, then by creation time.
// Keep the ordering identical to doseHistoryQuery: its first row must be this dose.
export function latestDoseQuery(supabase: SupabaseClient) {
  return supabase
    .from("doses")
    .select("id, dose_date, drug")
    .order("dose_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}

export const DOSE_HISTORY_LIMIT = 52;

// Newest first, same ordering as latestDoseQuery (keep them identical). Fetches one row over the cap to detect overflow.
export function doseHistoryQuery(supabase: SupabaseClient) {
  return supabase
    .from("doses")
    .select("id, dose_date, drug")
    .order("dose_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(DOSE_HISTORY_LIMIT + 1);
}

export function doseHistoryView(rows: Dose[] | null): { doses: Dose[]; truncated: boolean } {
  if (!rows) return { doses: [], truncated: false };
  return { doses: rows.slice(0, DOSE_HISTORY_LIMIT), truncated: rows.length > DOSE_HISTORY_LIMIT };
}

// dose_date is a YYYY-MM-DD calendar date, so format it in UTC to avoid a day shift.
export function formatDoseDate(iso: string): string {
  return new Date(Date.parse(iso)).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Drug and date as the history row shows them; names the row's buttons for screen readers.
export function doseRowLabel(dose: Pick<Dose, "drug" | "dose_date">): string {
  return `${DRUG_LABELS[dose.drug]}, ${formatDoseDate(dose.dose_date)}`;
}
