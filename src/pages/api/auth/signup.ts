import type { APIRoute } from "astro";
import { createClient } from "@/lib/supabase";
import { authErrorCode } from "@/lib/errors";

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const password = form.get("password") as string;

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect("/auth/signup?error=service_unavailable");
  }
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    const code = authErrorCode(error);
    if (code === "unexpected") {
      // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
      console.error("auth signup failed", { code: error.code, status: error.status, message: error.message });
    }
    return context.redirect(`/auth/signup?error=${code}`);
  }

  return context.redirect("/auth/confirm-email");
};
