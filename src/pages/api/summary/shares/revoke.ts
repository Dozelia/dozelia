import type { APIRoute } from "astro";
import { validationErrorCode } from "@/lib/errors";
import { ShareRevokeSchema } from "@/lib/services/summary-share";
import { createClient } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();

  const parsed = ShareRevokeSchema.safeParse({ share_id: form.get("share_id") });
  if (!parsed.success) {
    return context.redirect(`/summary?error=${validationErrorCode(parsed.error)}`);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/summary?error=service_unavailable");
  }

  const user = context.locals.user;
  if (!user) {
    return context.redirect("/summary?error=not_signed_in");
  }

  // The value is only a placeholder (Supabase needs a column to update): the database trigger stamps
  // the real revocation time. An id of another account, an ended or an unknown link matches 0 rows
  // (RLS plus the revoked_at filter) and gets the same neutral answer.
  const { data, error } = await supabase
    .from("summary_shares")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.share_id)
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .select("id");

  if (error) {
    // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
    console.error("share revoke failed", { code: error.code, message: error.message });
    return context.redirect("/summary?error=share_revoke_failed");
  }

  if (data.length === 0) {
    return context.redirect("/summary?error=share_not_active");
  }

  return context.redirect("/summary?success=share_revoked");
};
