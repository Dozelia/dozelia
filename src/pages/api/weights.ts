import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const entry_date = form.get("entry_date") as string;
  const weight = form.get("weight") as string;


  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/weight?error=service_unavailable");
  }

  // Let the form choose the owner, so caregivers can log weight for someone else.
  const userId = (form.get("user_id") as string) || context.locals.user?.id;

  await supabase.from("weight_entries").insert({
    user_id: userId,
    entry_date,
    weight_kg: parseFloat(weight.replace(",", ".")),
  });

  return context.redirect("/weight?success=weight_saved");
};
