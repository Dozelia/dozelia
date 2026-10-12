import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { validationErrorCode } from "@/lib/errors";

export const prerender = false;

const DoseDeleteSchema = z.object({
  dose_id: z.uuid("dose_invalid"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const dose_id = form.get("dose_id") as string;

  const parsed = DoseDeleteSchema.safeParse({ dose_id });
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

  const { error } = await supabase.from("doses").delete().eq("id", parsed.data.dose_id).eq("user_id", user.id);

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("dose delete failed", { code: error.code, message: error.message });
    return context.redirect("/dashboard?error=dose_delete_failed");
  }

  return context.redirect("/dashboard?success=dose_deleted");
};
