import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { validationErrorCode, weightSaveErrorCode } from "@/lib/errors";
import { WeightFieldsSchema } from "@/lib/services/weights";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const entry_date = form.get("entry_date") as string;
  const weight = form.get("weight") as string;

  const parsed = WeightFieldsSchema.safeParse({ entry_date, weight });
  if (!parsed.success) {
    return context.redirect(`/weight?error=${validationErrorCode(parsed.error)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/weight?error=service_unavailable");
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect("/weight?error=not_signed_in");
  }

  const { entry_date: parsedDate, weight: parsedWeight } = parsed.data;

  const { error } = await supabase.from("weight_entries").insert({
    user_id: user.id,
    entry_date: parsedDate,
    weight_kg: parsedWeight,
  });

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("weight insert failed", { code: error.code, message: error.message });
    return context.redirect(`/weight?error=${weightSaveErrorCode(error)}`);
  }

  return context.redirect("/weight?success=weight_saved");
};
