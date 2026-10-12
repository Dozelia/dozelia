import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { doseSaveErrorCode, validationErrorCode } from "@/lib/errors";
import { DRUGS } from "@/lib/drugs";
import { todayInWarsaw } from "@/lib/services/cycle";

export const prerender = false;

const DoseCreateSchema = z.object({
  drug: z.enum(DRUGS, { error: "drug_required" }),
  dose_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date_invalid")
    .refine((value) => value <= todayInWarsaw(new Date()), "date_in_future"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const drug = form.get("drug");
  const dose_date = form.get("dose_date") as string;

  const parsed = DoseCreateSchema.safeParse({ drug, dose_date });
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
