import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { validationErrorCode } from "@/lib/errors";

export const prerender = false;

const WeightDeleteSchema = z.object({
  weight_id: z.uuid("weight_invalid"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const weight_id = form.get("weight_id") as string;

  const parsed = WeightDeleteSchema.safeParse({ weight_id });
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

  const { data, error } = await supabase
    .from("weight_entries")
    .delete()
    .eq("id", parsed.data.weight_id)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("weight delete failed", { code: error.code, message: error.message });
    return context.redirect("/weight?error=weight_delete_failed");
  }

  // Another account's id, or an entry already gone, deletes nothing: never report that as deleted.
  if (data.length === 0) {
    return context.redirect("/weight?error=weight_invalid");
  }

  return context.redirect("/weight?success=weight_deleted");
};
