import { z } from "zod";
import { DRUGS } from "@/lib/drugs";
import { todayInWarsaw } from "@/lib/services/cycle";
import type { createClient } from "@/lib/supabase";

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
export function latestDoseQuery(supabase: SupabaseClient) {
  return supabase
    .from("doses")
    .select("id, dose_date, drug")
    .order("dose_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
}
