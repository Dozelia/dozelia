import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const supabase = createClient(context.request.headers, context.cookies);
  if (supabase) {
    // auth-js clears the local session even when the server call fails, so the redirect stays;
    // the failure (refresh token not revoked) must still reach the logs.
    const { error } = await supabase.auth.signOut();
    if (error) {
      // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
      console.error("auth signout failed", { code: error.code, status: error.status, message: error.message });
    }
  }
  return context.redirect("/");
};
