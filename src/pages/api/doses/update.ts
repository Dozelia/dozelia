import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { doseSaveErrorCode, validationErrorCode } from "@/lib/errors";
import { DoseFieldsSchema, latestDoseQuery } from "@/lib/services/doses";

export const prerender = false;

const DoseUpdateSchema = DoseFieldsSchema.extend({
  dose_id: z.uuid("dose_invalid"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const dose_id = form.get("dose_id");
  const drug = form.get("drug");
  const dose_date = form.get("dose_date") as string;

  const parsed = DoseUpdateSchema.safeParse({ dose_id, drug, dose_date });
  if (!parsed.success) {
    return context.redirect(`/dashboard?error=${validationErrorCode(parsed.error)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/dashboard?error=service_unavailable");
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect("/dashboard?error=not_signed_in");
  }

  const { dose_id: doseId, drug: parsedDrug, dose_date: parsedDoseDate } = parsed.data;

  const { data: latest, error: latestError } = await latestDoseQuery(supabase);
  if (latestError) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("dose latest lookup failed", { code: latestError.code, message: latestError.message });
    return context.redirect("/dashboard?error=save_failed");
  }

  if (latest?.id !== doseId) {
    return context.redirect("/dashboard?error=dose_invalid");
  }

  const { data, error } = await supabase
    .from("doses")
    .update({ drug: parsedDrug, dose_date: parsedDoseDate })
    .eq("id", doseId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("dose update failed", { code: error.code, message: error.message });
    return context.redirect(`/dashboard?error=${doseSaveErrorCode(error)}`);
  }

  if (data.length === 0) {
    return context.redirect("/dashboard?error=dose_invalid");
  }

  return context.redirect("/dashboard?success=dose_updated");
};
