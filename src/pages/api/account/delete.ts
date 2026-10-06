import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";

export const prerender = false;

const DeleteAccountSchema = z.object({
  confirm: z.literal("DELETE"),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const confirm = form.get("confirm") as string;

  const parsed = DeleteAccountSchema.safeParse({ confirm });
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid input";
    return context.redirect(`/profile?delete_error=${encodeURIComponent(message)}`);
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect(`/profile?delete_error=${encodeURIComponent("You must be signed in")}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return context.redirect(`/profile?delete_error=${encodeURIComponent("Account deletion is not configured")}`);
  }

  // Hard delete (shouldSoftDelete=false): a soft delete keeps the auth.users row and cascades nothing.
  // Proved by supabase/tests/database/account_deletion_cascade.test.sql and the CI empty-database check.
  const { error } = await admin.auth.admin.deleteUser(user.id, false);
  if (error) {
    return context.redirect(`/profile?delete_error=${encodeURIComponent(error.message)}`);
  }

  await supabase.auth.signOut();

  return context.redirect("/?deleted=1");
};
