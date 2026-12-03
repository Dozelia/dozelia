import type { FullConfig } from "@playwright/test";
import { assertLocalSupabase } from "../../scripts/assert-local-supabase.mjs";

// Refuses (exit 2) before the first test unless the base URL, the env files in cwd and the build the preview serves
// (dist/server/.dev.vars) all point at local Supabase: test-plan §7. The specs create and delete accounts.
export default function globalSetup(config: FullConfig) {
  const baseUrl = config.projects[0]?.use.baseURL;
  if (!baseUrl) throw new Error("playwright.config.ts must set use.baseURL for the local-Supabase guard.");
  assertLocalSupabase({ baseUrl });
}
