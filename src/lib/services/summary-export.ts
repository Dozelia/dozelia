import { DRUG_LABELS } from "@/lib/drugs";
import { SUMMARY_CSV_COPY } from "@/lib/errors";
import type { createClient } from "@/lib/supabase";
import type { Dose, WeightEntry } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

const BOM = "﻿";
const SEPARATOR = ";";
const LINE_END = "\r\n";

// RFC 4180: quote only when the field would break the row.
function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// Comma decimal with one digit: Polish spreadsheets read "31.5" as a date. No Intl, so the output is stable.
export function formatCsvWeightKg(kg: number): string {
  return kg.toFixed(1).replace(".", ",");
}

export function summaryCsvFileName(todayIso: string): string {
  return `dozelia-podsumowanie-${todayIso}.csv`;
}

// Same date: doses, then weight, then nausea.
const KIND_ORDER = { dose: 0, weight: 1, nausea: 2 } as const;

export function buildSummaryCsv(
  doses: Pick<Dose, "dose_date" | "drug">[],
  weights: Pick<WeightEntry, "entry_date" | "weight_kg">[],
  nauseaDays: string[],
): string {
  const events = [
    ...doses.map((dose) => ({
      order: KIND_ORDER.dose,
      date: dose.dose_date,
      cells: [SUMMARY_CSV_COPY.dose, dose.dose_date, DRUG_LABELS[dose.drug], ""],
    })),
    ...weights.map((entry) => ({
      order: KIND_ORDER.weight,
      date: entry.entry_date,
      cells: [SUMMARY_CSV_COPY.weight, entry.entry_date, "", formatCsvWeightKg(entry.weight_kg)],
    })),
    ...nauseaDays.map((day) => ({
      order: KIND_ORDER.nausea,
      date: day,
      cells: [SUMMARY_CSV_COPY.nausea, day, "", ""],
    })),
  ];
  // Array.prototype.sort is stable, so same-date doses keep the query's created_at order.
  events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.order - b.order));
  const lines = [[...SUMMARY_CSV_COPY.header], ...events.map((event) => event.cells)];
  return BOM + lines.map((cells) => cells.map(csvField).join(SEPARATOR) + LINE_END).join("");
}

interface PageError {
  code?: string;
  message: string;
}

export type FetchAllResult<T> = { rows: T[]; error: null } | { rows: null; error: PageError };

// Reads until an empty page, not a short one: the server's max_rows may be lower than pageSize.
// Hitting the page bound is a failure, never a silently cut file.
export async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PageError | null }>,
  pageSize = 1000,
  maxPages = 100,
): Promise<FetchAllResult<T>> {
  const rows: T[] = [];
  for (let page = 0; page < maxPages; page++) {
    const { data, error } = await fetchPage(rows.length, rows.length + pageSize - 1);
    if (error) return { rows: null, error };
    if (!data || data.length === 0) return { rows, error: null };
    rows.push(...data);
  }
  return { rows: null, error: { code: "export_too_large", message: `more than ${maxPages} pages` } };
}

// Ascending, with a total unique order so pages neither overlap nor skip.
// The explicit user_id filter backs up owner-only RLS: this route exports every row.
export function exportDosesPage(supabase: SupabaseClient, userId: string, from: number, to: number) {
  return supabase
    .from("doses")
    .select("dose_date, drug")
    .eq("user_id", userId)
    .order("dose_date", { ascending: true })
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);
}

export function exportWeightsPage(supabase: SupabaseClient, userId: string, from: number, to: number) {
  return supabase
    .from("weight_entries")
    .select("entry_date, weight_kg")
    .eq("user_id", userId)
    .order("entry_date", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);
}

export function exportNauseaPage(supabase: SupabaseClient, userId: string, from: number, to: number) {
  return supabase
    .from("nausea_days")
    .select("day_date")
    .eq("user_id", userId)
    .order("day_date", { ascending: true })
    .range(from, to);
}
