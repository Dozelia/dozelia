import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { doseSaveErrorCode, validationErrorCode } from "@/lib/errors";
import { DoseFieldsSchema } from "@/lib/services/doses";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const drug = form.get("drug");
  const dose_date = form.get("dose_date") as string;

  const parsed = DoseFieldsSchema.safeParse({ drug, dose_date });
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

  const { drug: parsedDrug, dose_date: parsedDoseDate } = parsed.data;

  const { error } = await supabase.from("doses").insert({
    user_id: user.id,
    drug: parsedDrug,
    dose_date: parsedDoseDate,
  });

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("dose insert failed", { code: error.code, message: error.message });
    return context.redirect(`/dashboard?error=${doseSaveErrorCode(error)}`);
  }

  return context.redirect("/dashboard?success=1");
};
