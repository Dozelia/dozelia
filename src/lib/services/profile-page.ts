import type { createClient } from "@/lib/supabase";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

interface ProfileRow {
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: string[];
  doctor_advised_different_protein: boolean;
}

export interface ProfilePageData {
  weight: number | null;
  goalWeight: number | null;
  dietaryExclusions: string[];
  doctorAdvisedDifferentProtein: boolean;
  // True exactly when the profile read returned an error other than "no row yet" (logged below). The page then
  // hides the form, so saving empty defaults cannot overwrite the stored exclusions.
  failed: boolean;
}

// PostgREST answers PGRST116 from .single() when the row does not exist yet: the expected empty-form case.
const NO_ROW = "PGRST116";

// The /profile load step. A failed read is logged with its database code, never shown raw on the page.
export async function loadProfile(supabase: SupabaseClient, userId: string): Promise<ProfilePageData> {
  const { data, error } = await supabase
    .from("profiles")
    .select("weight, goal_weight, dietary_exclusions, doctor_advised_different_protein")
    .eq("id", userId)
    .single();
  const failed = Boolean(error) && error?.code !== NO_ROW;
  if (failed && error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the page
    console.error("profile lookup failed", { code: error.code, message: error.message });
  }
  const row: ProfileRow | null = error ? null : data;
  return {
    weight: row?.weight ?? null,
    goalWeight: row?.goal_weight ?? null,
    dietaryExclusions: row?.dietary_exclusions ?? [],
    doctorAdvisedDifferentProtein: row?.doctor_advised_different_protein ?? false,
    failed,
  };
}
