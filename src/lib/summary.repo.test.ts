import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(join(__dirname, "../pages/summary.astro"), "utf8");

// Pins the required "does not replace a doctor" notice on the printable summary (lessons: pin disclaimer wording).
describe("doctor summary page", () => {
  it("renders the meal-plan disclaimer from its constant", () => {
    expect(page).toContain("MEAL_PLAN_DISCLAIMER");
    expect(page).toContain("{MEAL_PLAN_DISCLAIMER.heading}");
    expect(page).toContain("{MEAL_PLAN_DISCLAIMER.body}");
  });
});

const shared = readFileSync(join(__dirname, "../pages/shared/[token].astro"), "utf8");

// The public page keeps the notice and reads only through the anon RPC, never a session or the service role.
describe("shared summary page", () => {
  it("renders the meal-plan disclaimer from its constant", () => {
    expect(shared).toContain("{MEAL_PLAN_DISCLAIMER.heading}");
    expect(shared).toContain("{MEAL_PLAN_DISCLAIMER.body}");
  });

  it("reads through the anon client and the shared_summary function", () => {
    expect(shared).toContain('rpc("shared_summary"');
    expect(shared).toContain("createAnonClient");
    expect(shared).not.toContain("supabase-admin");
    expect(shared).not.toContain("Astro.locals.user");
  });

  it("sends the privacy headers", () => {
    expect(shared).toContain("X-Robots-Tag");
    expect(shared).toContain("no-store");
    expect(shared).toContain("no-referrer");
  });
});

// The owner page lists links without ever showing a URL, token or hash (only the hash is stored).
describe("owner share list on the summary page", () => {
  it("loads the active links and posts to the revoke route", () => {
    expect(page).toContain("activeSharesQuery");
    expect(page).toContain("/api/summary/shares/revoke");
  });

  it("never renders a share URL or hash", () => {
    expect(page).not.toContain("token_hash");
    expect(page).not.toContain("shareUrl");
    expect(page).not.toContain("/shared/");
  });
});
