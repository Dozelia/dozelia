import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { defineMiddleware } from "astro:middleware";
import { isPublicSharePath } from "@/lib/services/summary-share";
import { createClient } from "@/lib/supabase";

const PROTECTED_ROUTES = ["/dashboard", "/profile", "/taper", "/weight", "/summary", "/timeline"];

export const onRequest = defineMiddleware(async (context, next) => {
  // The public share page reads without a session: no cookie read or refresh, never redirected.
  if (isPublicSharePath(context.url.pathname)) {
    context.locals.user = null;
    return next();
  }

  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    // No session is the normal anonymous case; anything else (an Auth outage) must reach the logs,
    // or it looks exactly like a signed-out visitor.
    if (error && !isAuthSessionMissingError(error)) {
      // eslint-disable-next-line no-console -- raw server errors stay in logs, never in the URL
      console.error("auth getUser failed", { code: error.code, status: error.status, message: error.message });
    }
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  if (PROTECTED_ROUTES.some((route) => context.url.pathname.startsWith(route))) {
    if (!context.locals.user) {
      return context.redirect("/auth/signin");
    }
  }

  return next();
});
