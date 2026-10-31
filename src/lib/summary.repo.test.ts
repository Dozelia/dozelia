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

// Round-2 layout invariants of the owner page (S-49).
describe("summary page layout and busy state", () => {
  it("takes the busy label from SHARE_COPY.creating, never a literal", () => {
    expect(page).toContain("data-busy-label={SHARE_COPY.creating}");
    expect(page).not.toContain("Tworzenie linku");
  });

  it("disables only the submit button while the link is created", () => {
    const script = page.slice(page.indexOf("<script>"));
    expect(script).toContain("shareButton.disabled = true");
    expect(script).not.toMatch(/fieldset|querySelectorAll|lifetime_days|consent/);
    expect(script).toContain("event.persisted");
  });

  it("hides the share column and the header buttons in print", () => {
    expect(page).toContain('<div class="flex flex-col gap-5 print:hidden">');
    expect(page).toContain('<div class="flex flex-wrap gap-3 print:hidden">');
    expect(page).toContain('className="print:hidden"');
  });

  it("keeps focus order equal to visual order: share column before the sections, no order- class", () => {
    expect(page.indexOf('id="share-card"')).toBeGreaterThan(-1);
    expect(page.indexOf('id="share-card"')).toBeLessThan(page.indexOf("<SummarySections"));
    expect(page).not.toMatch(/class[^=]*=\s*"[^"]*\border-\d/);
    expect(page).not.toMatch(/\border-(first|last|none)\b/);
  });
});
