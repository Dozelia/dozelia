import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const AUTH_PAGES = ["src/pages/auth/signin.astro", "src/pages/auth/signup.astro", "src/pages/auth/confirm-email.astro"];
const ENTRY_FILES = [
  ...AUTH_PAGES,
  "src/components/Topbar.astro",
  "src/components/Welcome.astro",
  "src/pages/index.astro",
];

describe("entry screens show only the brand", () => {
  it("renders the brand header on the auth pages", () => {
    for (const rel of AUTH_PAGES) {
      expect(read(rel), `${rel} imports AuthHeader`).toContain('"@/components/AuthHeader.astro"');
    }
  });

  it("renders the brand in the home Topbar", () => {
    expect(read("src/components/Topbar.astro")).toContain('"@/components/Brand.astro"');
  });

  it("never pulls in the signed-in navigation", () => {
    for (const rel of ENTRY_FILES) {
      const source = read(rel);
      expect(source, `${rel} imports navigation`).not.toContain("@/lib/navigation");
      expect(source, `${rel} has the shell navigation label`).not.toContain("Główna nawigacja");
    }
  });
});

describe("no emoji as UI", () => {
  it("keeps pictographic characters out of every .astro and .tsx under src", () => {
    const files = walk(join(ROOT, "src")).filter((f) => f.endsWith(".astro") || f.endsWith(".tsx"));
    expect(files.length).toBeGreaterThan(0);
    const offenders = files.filter((f) => /\p{Extended_Pictographic}/u.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
