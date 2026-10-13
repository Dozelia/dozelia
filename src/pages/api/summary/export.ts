import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import type { Dose, WeightEntry } from "@/types";
import { todayInWarsaw } from "@/lib/services/cycle";
import {
  buildSummaryCsv,
  exportDosesPage,
  exportNauseaPage,
  exportWeightsPage,
  fetchAllRows,
  summaryCsvFileName,
  type FetchAllResult,
} from "@/lib/services/summary-export";

export const prerender = false;

// A thrown (network) error counts as a failed lookup, like a returned one.
async function guarded<T>(read: () => Promise<FetchAllResult<T>>): Promise<FetchAllResult<T>> {
  try {
    return await read();
  } catch (error) {
    return { rows: null, error: { message: error instanceof Error ? error.message : "unknown error" } };
  }
}

export const GET: APIRoute = async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/summary?error=service_unavailable");
  }

  const { user } = context.locals;
  if (!user) {
    return context.redirect("/auth/signin");
  }

  // RLS keeps every read owner-only; all-or-nothing: one failed lookup means no file.
  const [doses, weights, nausea] = await Promise.all([
    guarded(() =>
      fetchAllRows<Pick<Dose, "dose_date" | "drug">>((from, to) => exportDosesPage(supabase, user.id, from, to)),
    ),
    guarded(() =>
      fetchAllRows<Pick<WeightEntry, "entry_date" | "weight_kg">>((from, to) =>
        exportWeightsPage(supabase, user.id, from, to),
      ),
    ),
    guarded(() => fetchAllRows<{ day_date: string }>((from, to) => exportNauseaPage(supabase, user.id, from, to))),
  ]);

  if (doses.error || weights.error || nausea.error) {
    for (const [kind, result] of [
      ["doses", doses],
      ["weights", weights],
      ["nausea", nausea],
    ] as const) {
      if (result.error) {
        // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
        console.error(`summary export ${kind} lookup failed`, {
          code: result.error.code,
          message: result.error.message,
        });
      }
    }
    return context.redirect("/summary?error=export_failed");
  }

  const csv = buildSummaryCsv(
    doses.rows,
    weights.rows,
    nausea.rows.map((row) => row.day_date),
  );
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${summaryCsvFileName(todayInWarsaw(new Date()))}"`,
      "Cache-Control": "no-store",
    },
  });
};
