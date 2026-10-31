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
    } = await supabase.auth.getUser();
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
