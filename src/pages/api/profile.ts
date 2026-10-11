import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { validationErrorCode } from "@/lib/errors";

export const prerender = false;

const decimalKg = z
  .string()
  .regex(/^\d{1,3}(\.\d)?$/, "weight_format")
  .transform(Number)
  .pipe(z.number().min(30, "weight_range").max(300, "weight_range"));

const ProfileUpdateSchema = z.object({
  weight: decimalKg,
  goal_weight: z.union([z.literal(""), decimalKg]),
  dietary_exclusions: z.array(z.enum(["lactose_intolerance", "vegetarian", "vegan", "gluten_free"])),
  doctor_advised_different_protein: z.union([z.null(), z.literal("1")]).transform((value) => value === "1"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const weight = form.get("weight") as string;
  const goal_weight = form.get("goal_weight") as string;
  const dietary_exclusions = form.getAll("dietary_exclusions");
  const doctor_advised_different_protein = form.get("doctor_advised_different_protein");

  const parsed = ProfileUpdateSchema.safeParse({
    weight,
    goal_weight,
    dietary_exclusions,
    doctor_advised_different_protein,
  });
  if (!parsed.success) {
    return context.redirect(`/profile?error=${validationErrorCode(parsed.error)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/profile?error=service_unavailable");
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect("/profile?error=not_signed_in");
  }

  const {
    weight: parsedWeight,
    goal_weight: parsedGoalWeight,
    dietary_exclusions: parsedDietaryExclusions,
    doctor_advised_different_protein: parsedDoctorAdvised,
  } = parsed.data;

  const { error } = await supabase
    .from("profiles")
    .update({
      weight: parsedWeight,
      goal_weight: parsedGoalWeight === "" ? null : parsedGoalWeight,
      dietary_exclusions: parsedDietaryExclusions,
      doctor_advised_different_protein: parsedDoctorAdvised,
    })
    .eq("id", user.id);

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("profile update failed", { code: error.code, message: error.message });
    return context.redirect("/profile?error=save_failed");
  }

  return context.redirect("/profile?success=1");
};
