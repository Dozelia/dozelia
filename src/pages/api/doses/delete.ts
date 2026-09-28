import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";

export const prerender = false;

const DoseDeleteSchema = z.object({
  dose_id: z.uuid("Invalid dose"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const dose_id = form.get("dose_id") as string;

  const parsed = DoseDeleteSchema.safeParse({ dose_id });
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

  const { error } = await supabase.from("doses").delete().eq("id", parsed.data.dose_id).eq("user_id", user.id);

  if (error) {
    return context.redirect(`/dashboard?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect("/dashboard?success=1");
};
