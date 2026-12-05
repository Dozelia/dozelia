import type { createClient } from "@/lib/supabase";
import { doseHistoryQuery, doseHistoryView, latestDoseQuery } from "@/lib/services/doses";
import { isNauseaToday, loadNauseaCounts, nauseaTodayQuery } from "@/lib/services/nausea";
import { effectiveWeight, latestWeightQuery } from "@/lib/services/weights";
import type { DietaryExclusion, Dose, Meal } from "@/types";

type SupabaseClient = NonNullable<ReturnType<typeof createClient>>;

interface ProfileRow {
  weight: number | null;
  goal_weight: number | null;
  dietary_exclusions: DietaryExclusion[];
  doctor_advised_different_protein: boolean;
}

export interface DashboardData {
  weight: number | null;
  weightEntryDate: string | null;
  dietaryExclusions: DietaryExclusion[];
  doctorAdvisedDifferentProtein: boolean;
  dose: Dose | null;
  meals: Meal[];
  doseHistory: Dose[];
  historyTruncated: boolean;
  nausea: boolean;
  nauseaCounts: Map<string, number> | null;
}

// A failed read is logged with its database code; the page shows the fallback, never the raw error.
function logLookup(what: string, error: { code?: string; message: string } | null) {
  if (!error) return;
  // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the page
  console.error(`dashboard ${what} lookup failed`, { code: error.code, message: error.message });
}

// The dashboard's load step. `todayIso` always comes from todayInWarsaw(new Date()) in the page.
export async function loadDashboard(
  supabase: SupabaseClient,
  userId: string,
  todayIso: string,
): Promise<DashboardData> {
  const [
    { data: profileData, error: profileError },
    { data: doseData, error: doseError },
    { data: mealsData, error: mealsError },
    { data: historyData, error: historyError },
    { data: nauseaData, error: nauseaError },
    { data: latestWeightData, error: latestWeightError },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("weight, goal_weight, dietary_exclusions, doctor_advised_different_protein")
      .eq("id", userId)
      .single(),
    latestDoseQuery(supabase),
    supabase.from("meals").select("id, name, protein_g, description, dietary_tags, nausea_friendly"),
    doseHistoryQuery(supabase),
    nauseaTodayQuery(supabase, todayIso),
    latestWeightQuery(supabase),
  ]);
  logLookup("profile", profileError);
  logLookup("latest dose", doseError);
  logLookup("meals", mealsError);
  logLookup("dose history", historyError);
  logLookup("nausea today", nauseaError);
  logLookup("latest weight", latestWeightError);

  let weight: number | null = null;
  let dietaryExclusions: DietaryExclusion[] = [];
  let doctorAdvisedDifferentProtein = false;
  const profileRow: ProfileRow | null = profileData;
  if (profileRow) {
    weight = profileRow.weight;
    dietaryExclusions = profileRow.dietary_exclusions;
    doctorAdvisedDifferentProtein = profileRow.doctor_advised_different_protein;
  }
  // A failed lookup (table not migrated yet) is null: the profile weight is used.
  const effective = effectiveWeight(weight, latestWeightData);
  const { doses: doseHistory, truncated: historyTruncated } = doseHistoryView(historyData);
  // The history is newest first, so the last row is the oldest shown dose. A failed or possibly cut-off
  // lookup leaves nauseaCounts null: the rows then show no nausea line rather than a false "none".
  const nauseaCounts = await loadNauseaCounts(supabase, doseHistory, todayIso);

  return {
    weight: effective?.weightKg ?? null,
    weightEntryDate: effective?.entryDate ?? null,
    dietaryExclusions,
    doctorAdvisedDifferentProtein,
    dose: doseData,
    meals: mealsData ?? [],
    doseHistory,
    historyTruncated,
    // A failed or empty lookup means "not saved": the checkbox stays unticked and the plan unchanged.
    nausea: isNauseaToday(nauseaData),
    nauseaCounts,
  };
}
