import { z } from "zod";
import type { createClient } from "@/lib/supabase";
import type { Dose } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

// The dashboard checkbox posts `nausea=1` when ticked and nothing when unticked.
// "1" saves today, absent or "0" clears it, anything else is refused.
export const NauseaToggleSchema = z
  .enum(["1", "0"], "nausea_invalid")
  .nullish()
  .transform((value) => value === "1");

// `todayIso` always comes from todayInWarsaw(new Date()), never from the client.
export function nauseaTodayQuery(supabase: SupabaseClient, todayIso: string) {
  return supabase.from("nausea_days").select("day_date").eq("day_date", todayIso);
}

export function isNauseaToday(rows: { day_date: string }[] | null | undefined): boolean {
  return (rows?.length ?? 0) > 0;
}

// Display window after a dose, not a clinical threshold (roadmap S-39: "until next dose, short cap").
export const NAUSEA_WINDOW_DAYS = 7;
// `max_rows` in supabase/config.toml: a lookup returning this many rows may be cut off.
export const NAUSEA_QUERY_MAX_ROWS = 1000;

export function nauseaSinceQuery(supabase: SupabaseClient, fromIso: string) {
  return supabase.from("nausea_days").select("day_date").gte("day_date", fromIso).order("day_date");
}

function shiftIsoDate(iso: string, days: number): string {
  const date = new Date(Date.parse(iso));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Saved nausea days per dose: dose_date <= day <= min(day before the next strictly later dose date,
// dose_date + 6 days, today). Input order does not matter; same-date doses share a window.
export function nauseaDaysAfterDose(
  doses: Pick<Dose, "id" | "dose_date">[],
  nauseaDates: string[],
  todayIso: string,
): Map<string, number> {
  const doseDates = [...new Set(doses.map((dose) => dose.dose_date))].sort();
  const counts = new Map<string, number>();
  for (const dose of doses) {
    const nextDate = doseDates.find((date) => date > dose.dose_date);
    let end = shiftIsoDate(dose.dose_date, NAUSEA_WINDOW_DAYS - 1);
    if (nextDate) {
      const beforeNext = shiftIsoDate(nextDate, -1);
      if (beforeNext < end) end = beforeNext;
    }
    if (todayIso < end) end = todayIso;
    const days = new Set(nauseaDates.filter((date) => date >= dose.dose_date && date <= end));
    counts.set(dose.id, days.size);
  }
  return counts;
}

// Saved days shown on the doctor summary, newest first; the query fetches one extra row to detect a cut-off.
export const NAUSEA_SUMMARY_LIMIT = 90;

export function nauseaListQuery(supabase: SupabaseClient) {
  return supabase
    .from("nausea_days")
    .select("day_date")
    .order("day_date", { ascending: false })
    .limit(NAUSEA_SUMMARY_LIMIT + 1);
}

export function nauseaDaysView(rows: { day_date: string }[] | null): { days: string[]; truncated: boolean } {
  if (!rows) return { days: [], truncated: false };
  return {
    days: rows.slice(0, NAUSEA_SUMMARY_LIMIT).map((row) => row.day_date),
    truncated: rows.length > NAUSEA_SUMMARY_LIMIT,
  };
}

// Nausea days per dose for the doctor summary. `doses` is newest first, so the last row is the oldest one shown.
// Returns null (rows then show no nausea line rather than a false "none") when there are no doses, the lookup
// failed, or the result may have been cut off at NAUSEA_QUERY_MAX_ROWS.
export async function loadNauseaCounts(
  supabase: SupabaseClient,
  doses: Pick<Dose, "id" | "dose_date">[],
  todayIso: string,
): Promise<Map<string, number> | null> {
  const oldestDose = doses.at(-1);
  if (!oldestDose) return null;
  const { data, error } = await nauseaSinceQuery(supabase, oldestDose.dose_date);
  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the page
    console.error("nausea history lookup failed", { code: error.code, message: error.message });
    return null;
  }
  if (data.length >= NAUSEA_QUERY_MAX_ROWS) return null;
  const rows: { day_date: string }[] = data;
  return nauseaDaysAfterDose(
    doses,
    rows.map((row) => row.day_date),
    todayIso,
  );
}
