import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { validationErrorCode, weightSaveErrorCode } from "@/lib/errors";
import { WeightFieldsSchema } from "@/lib/services/weights";

export const prerender = false;

const WeightUpdateSchema = WeightFieldsSchema.extend({
  weight_id: z.uuid("weight_invalid"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const weight_id = form.get("weight_id");
  const entry_date = form.get("entry_date") as string;
  const weight = form.get("weight") as string;

  const parsed = WeightUpdateSchema.safeParse({ weight_id, entry_date, weight });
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

  const { weight_id: weightId, entry_date: parsedDate, weight: parsedWeight } = parsed.data;

  const { data, error } = await supabase
    .from("weight_entries")
    .update({ entry_date: parsedDate, weight_kg: parsedWeight })
    .eq("id", weightId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("weight update failed", { code: error.code, message: error.message });
    return context.redirect(`/weight?error=${weightSaveErrorCode(error)}`);
  }

  if (data.length === 0) {
    return context.redirect("/weight?error=weight_invalid");
  }

  return context.redirect("/weight?success=weight_updated");
};
