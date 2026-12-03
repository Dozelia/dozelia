import type { APIRoute } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { validationErrorCode } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase-admin";

export const prerender = false;

const DeleteAccountSchema = z.object({
  confirm: z.literal("DELETE", { error: "confirm_delete" }),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const confirm = form.get("confirm") as string;

  const parsed = DeleteAccountSchema.safeParse({ confirm });
  if (!parsed.success) {
    return context.redirect(`/profile?delete_error=${validationErrorCode(parsed.error)}`);
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect("/profile?delete_error=not_signed_in");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return context.redirect("/profile?delete_error=service_unavailable");
  }

  // Hard delete (shouldSoftDelete=false): a soft delete keeps the auth.users row and cascades nothing.
  // Proved by supabase/tests/database/account_deletion_cascade.test.sql and the CI empty-database check.
  const { error } = await admin.auth.admin.deleteUser(user.id, false);
  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("account delete failed", { code: error.code, status: error.status, message: error.message });
    return context.redirect("/profile?delete_error=account_delete_failed");
  }

  // The account is already gone, so the redirect stays; a failed sign-out is still logged.
  const { error: signOutError } = await supabase.auth.signOut();
  if (signOutError) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("account delete signout failed", {
      code: signOutError.code,
      status: signOutError.status,
      message: signOutError.message,
    });
  }

  return context.redirect("/?deleted=1");
};
