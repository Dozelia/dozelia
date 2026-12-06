import type { createClient } from "@/lib/supabase";
import { weightHistoryQuery, weightHistoryView, type WeightHistoryRow } from "@/lib/services/weights";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

export interface WeightPageData {
  entries: WeightHistoryRow[];
  truncated: boolean;
  // True exactly when the history read returned an error (logged below), never for an empty result.
  failed: boolean;
}

// The /weight load step. A failed read is logged with its database code; the page shows the load-failed alert
// instead of an empty history, never the raw error.
export async function loadWeightHistory(supabase: SupabaseClient): Promise<WeightPageData> {
  const { data, error } = await weightHistoryQuery(supabase);
  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the page
    console.error("weight history lookup failed", { code: error.code, message: error.message });
    return { entries: [], truncated: false, failed: true };
  }
  return { ...weightHistoryView(data), failed: false };
}
