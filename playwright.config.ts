import { defineConfig, devices } from "@playwright/test";
import { assertLocalSupabase } from "./scripts/assert-local-supabase.mjs";

// Same default as scripts/smoke.mjs.
const baseURL = process.env.BASE_URL ?? "http://localhost:4321";

// Local-data guard (test-plan §7), run twice: here, before Playwright starts the webServer (it builds and requests
// `/` before globalSetup runs), and again in global-setup.ts, after the build, against the dist/server/.dev.vars the
// preview actually serves.
assertLocalSupabase({ baseUrl: baseURL });

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  // No retries: a retry hides flakiness and spends the Supabase Auth rate budget shared with smoke.
  retries: 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Creates the per-run user over HTTP and saves its session; `teardown` deletes it after every dependent project.
    { name: "setup", testMatch: /.*\.setup\.ts/, teardown: "teardown" },
    { name: "teardown", testMatch: /.*\.teardown\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: "npm run build && npm run preview -- --port 4321",
    url: baseURL,
    // CI reuses the smoke job's preview; locally always build from the current tree.
    reuseExistingServer: !!process.env.CI,
    // Astro 7 moves `astro preview` into a background daemon when it detects an agent; keep it in the foreground.
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
    timeout: 240_000,
  },
});
