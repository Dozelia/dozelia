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

  it("checks the rate limit before the token format and the database", () => {
    const limit = shared.indexOf("checkShareRateLimit(env.SHARE_RATE_LIMITER");
    expect(limit).toBeGreaterThan(-1);
    expect(limit).toBeLessThan(shared.indexOf("isValidShareToken(token)"));
    expect(limit).toBeLessThan(shared.indexOf('rpc("shared_summary"'));
  });

  it("answers 404, 429 with Retry-After, and 503", () => {
    expect(shared).toContain("Astro.response.status = 404");
    expect(shared).toContain("Astro.response.status = 429");
    expect(shared).toContain('headers.set("Retry-After", "60")');
    expect(shared).toContain("Astro.response.status = 503");
  });

  it("maps each outcome to its copy constants and notice", () => {
    expect(shared).toMatch(
      /not_found:\s*{\s*heading: SHARED_SUMMARY_COPY\.notFoundHeading,\s*body: SHARED_SUMMARY_COPY\.notFoundBody,\s*variant: "info",\s*role: undefined,/,
    );
    expect(shared).toMatch(
      /limited:\s*{\s*heading: SHARED_SUMMARY_COPY\.rateLimitedHeading,\s*body: SHARED_SUMMARY_COPY\.rateLimitedBody,\s*variant: "warning",\s*role: "alert",/,
    );
    expect(shared).toMatch(
      /unavailable:\s*{\s*heading: SHARED_SUMMARY_COPY\.heading,\s*body: SHARED_SUMMARY_COPY\.unavailableBody,\s*variant: "destructive",\s*role: "alert",/,
    );
  });

  it("shows no brand line, account data or navigation", () => {
    expect(shared).not.toContain("Dozelia");
    expect(shared).not.toContain("Astro.locals");
    expect(shared).not.toMatch(/\bemail\b/i);
    expect(shared).not.toContain("AppShell");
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

// Print sheet (S-51): the summary prints dark on white whatever the theme, and nothing in the printed markup carries a
// theme-dependent `dark:` utility.
describe("print sheet", () => {
  const css = readFileSync(join(__dirname, "../styles/global.css"), "utf8");
  const sections = readFileSync(join(__dirname, "../components/SummarySections.astro"), "utf8");

  const block = (source: string, header: string) => {
    const start = source.indexOf(header);
    expect(start, `${header} block`).toBeGreaterThanOrEqual(0);
    let depth = 0;
    for (let i = source.indexOf("{", start); i < source.length; i++) {
      if (source[i] === "{") depth++;
      if (source[i] === "}" && --depth === 0) return source.slice(source.indexOf("{", start) + 1, i);
    }
    throw new Error(`${header} block not closed`);
  };
  const declarations = (body: string) =>
    new Map([...body.matchAll(/(--[a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));

  const paper = declarations(block(block(css, "@media print"), ".paper"));
  const root = declarations(block(css, ":root {"));

  it("re-declares only token names that already exist in :root", () => {
    expect(paper.size).toBeGreaterThan(0);
    for (const name of paper.keys()) expect(root.has(name), name).toBe(true);
  });

  it("covers every token the printed area uses", () => {
    for (const name of [
      "--background",
      "--foreground",
      "--card",
      "--card-foreground",
      "--muted",
      "--muted-foreground",
      "--border",
      "--input",
      "--primary",
      "--info",
      "--ring",
    ]) {
      expect(paper.has(name), name).toBe(true);
    }
  });

  it("prints ink on white with mid-grey rules", () => {
    expect(paper.get("--foreground")).toBe("oklch(0.18 0.01 205)");
    expect(paper.get("--background")).toBe("oklch(1 0 0)");
    expect(paper.get("--border")).toBe("oklch(0.55 0.01 205)");
    expect(paper.get("--input")).toBe("oklch(0.55 0.01 205)");
  });

  it("sets the page margin", () => {
    expect(block(css, "@page")).toMatch(/margin:\s*16mm/);
  });

  it("puts the paper scope on both page wrappers and keeps the print buttons hidden", () => {
    for (const source of [page, shared]) {
      expect(source).toMatch(/<div class="paper /);
      expect(source).toMatch(/id="print-summary"[^>]*print:hidden/);
    }
  });

  it("keeps the action status notices off the printed sheet", () => {
    expect(page).toContain('<Alert variant="success" role={undefined} className="print:hidden">');
    expect(page).toContain('<Alert variant="destructive" role={undefined} className="print:hidden">');
  });

  it("has no dark: utility in the printed markup except the hidden revoke button", () => {
    expect(sections).not.toContain("dark:");
    expect(shared).not.toContain("dark:");
    expect(page.match(/dark:/g) ?? []).toHaveLength(1);
    expect(page).toContain("dark:bg-destructive");
  });
});
