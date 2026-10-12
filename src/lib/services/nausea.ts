import { z } from "zod";
import type { createClient } from "@/lib/supabase";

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
