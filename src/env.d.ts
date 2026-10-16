declare namespace App {
  interface Locals {
    user: import("@supabase/supabase-js").User | null;
  }
}

declare namespace Cloudflare {
  interface Env {
    SHARE_RATE_LIMITER?: import("@/lib/services/summary-share").ShareRateLimiter;
  }
}

declare module "cloudflare:workers" {
  export const env: Cloudflare.Env;
}
