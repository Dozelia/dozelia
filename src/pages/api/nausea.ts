import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { validationErrorCode } from "@/lib/errors";
import { todayInWarsaw } from "@/lib/services/cycle";
import { NauseaToggleSchema } from "@/lib/services/nausea";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();

  const parsed = NauseaToggleSchema.safeParse(form.get("nausea"));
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

  // The saved day is always today in Warsaw; the form never supplies a date.
  const dayDate = todayInWarsaw(new Date());

  const { error } = parsed.data
    ? await supabase
        .from("nausea_days")
        .upsert({ user_id: user.id, day_date: dayDate }, { onConflict: "user_id,day_date", ignoreDuplicates: true })
    : await supabase.from("nausea_days").delete().eq("user_id", user.id).eq("day_date", dayDate);

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("nausea save failed", { code: error.code, message: error.message });
    return context.redirect("/dashboard?error=nausea_save_failed");
  }

  return context.redirect(`/dashboard?success=${parsed.data ? "nausea_saved" : "nausea_cleared"}`);
};
