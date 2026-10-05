import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { DRUGS } from "@/lib/drugs";
import { todayInWarsaw } from "@/lib/services/cycle";

export const prerender = false;

const DoseCreateSchema = z.object({
  drug: z.enum(DRUGS, { error: "Choose your medication" }),
  dose_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
    .refine((value) => value <= todayInWarsaw(new Date()), "Dose date cannot be in the future"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const drug = form.get("drug");
  const dose_date = form.get("dose_date") as string;

  const parsed = DoseCreateSchema.safeParse({ drug, dose_date });
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return context.redirect(`/dashboard?error=${encodeURIComponent(message)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/dashboard?error=${encodeURIComponent("Supabase is not configured")}`);
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect(`/dashboard?error=${encodeURIComponent("You must be signed in")}`);
  }

  const { drug: parsedDrug, dose_date: parsedDoseDate } = parsed.data;

  const { error } = await supabase.from("doses").insert({
    user_id: user.id,
    drug: parsedDrug,
    dose_date: parsedDoseDate,
  });

  if (error) {
    return context.redirect(`/dashboard?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect("/dashboard?success=1");
};
