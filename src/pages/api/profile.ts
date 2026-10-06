import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";

export const prerender = false;

const decimalKg = z
  .string()
  .regex(/^\d{1,3}(\.\d)?$/, "Enter a number with at most 1 decimal place")
  .transform(Number)
  .pipe(z.number().min(30).max(300));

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
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return context.redirect(`/profile?error=${encodeURIComponent(message)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/profile?error=${encodeURIComponent("Supabase is not configured")}`);
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect(`/profile?error=${encodeURIComponent("You must be signed in")}`);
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
    return context.redirect(`/profile?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect("/profile?success=1");
};
