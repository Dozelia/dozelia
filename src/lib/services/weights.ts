import { z } from "zod";
import { todayInWarsaw } from "@/lib/services/cycle";
import type { createClient } from "@/lib/supabase";
import { formatPlDecimal } from "@/lib/utils";
import type { WeightEntry } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

// Single source of the weight rule for the profile form and the weight log.
// The 30-300 range must stay equal to the CHECK on weight_entries.weight_kg
// (supabase/migrations/20261012140000_create_weight_entries.sql): change both together.
export const WeightKgSchema = z
  .string()
  .regex(/^\d{1,3}(\.\d)?$/, "weight_format")
  .transform(Number)
  .pipe(z.number().min(30, "weight_range").max(300, "weight_range"));

function isRealCalendarDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// Shared by the create route and the update route.
export const WeightFieldsSchema = z.object({
  entry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid")
    .refine(isRealCalendarDate, "date_invalid")
    .refine((value) => value <= todayInWarsaw(new Date()), "weight_date_in_future"),
  weight: WeightKgSchema,
});

export const WEIGHT_HISTORY_LIMIT = 90;

// Newest first. Fetches one row over the cap: it only serves as the "previous entry" of the last shown row.
export function weightHistoryQuery(supabase: SupabaseClient) {
  return supabase
    .from("weight_entries")
    .select("id, entry_date, weight_kg")
    .order("entry_date", { ascending: false })
    .limit(WEIGHT_HISTORY_LIMIT + 1);
}

// The log is the source of truth for the protein target; the profile weight is only the fallback.
export function latestWeightQuery(supabase: SupabaseClient) {
  return supabase
    .from("weight_entries")
    .select("entry_date, weight_kg")
    .order("entry_date", { ascending: false })
    .limit(1)
    .maybeSingle();
}

export interface EffectiveWeight {
  weightKg: number;
  source: "log" | "profile";
  entryDate: string | null;
}

export function effectiveWeight(
  profileWeight: number | null,
  latest: { entry_date: string; weight_kg: number } | null,
): EffectiveWeight | null {
  if (latest) return { weightKg: latest.weight_kg, source: "log", entryDate: latest.entry_date };
  if (profileWeight !== null) return { weightKg: profileWeight, source: "profile", entryDate: null };
  return null;
}

export interface WeightHistoryRow extends WeightEntry {
  /** Difference to the next-older entry in kg; null for the user's oldest entry overall. */
  change: number | null;
}

export function weightHistoryView(rows: WeightEntry[] | null): { entries: WeightHistoryRow[]; truncated: boolean } {
  if (!rows) return { entries: [], truncated: false };
  const entries = rows.slice(0, WEIGHT_HISTORY_LIMIT).map((row, index) => {
    const older = rows.at(index + 1);
    // Integer tenths of a kilogram avoid float noise (82.5 - 82.4 is not 0.1 in floating point).
    const change = older ? (Math.round(row.weight_kg * 10) - Math.round(older.weight_kg * 10)) / 10 : null;
    return { id: row.id, entry_date: row.entry_date, weight_kg: row.weight_kg, change };
  });
  return { entries, truncated: rows.length > WEIGHT_HISTORY_LIMIT };
}

export function weightTrendPoints(entries: WeightHistoryRow[]): { date: string; value: number }[] {
  return entries.map((entry) => ({ date: entry.entry_date, value: entry.weight_kg }));
}

export function formatWeightKg(kg: number): string {
  return `${formatPlDecimal(kg)} kg`;
}

export function formatWeightChange(change: number): string {
  const tenths = Math.round(change * 10);
  if (tenths === 0) return "bez zmian";
  const sign = tenths > 0 ? "+" : "−";
  return `${sign}${formatPlDecimal(Math.abs(tenths) / 10)} kg`;
}
