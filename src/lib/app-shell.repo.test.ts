import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { APP_NAV } from "./navigation";

const ROOT = process.cwd();

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const pages = walk(join(ROOT, "src/pages"))
  .map((file) => relative(ROOT, file).split("\\").join("/"))
  .filter((rel) => rel.endsWith(".astro") && !rel.startsWith("src/pages/api/"));

// "src/pages/summary/share.astro" -> "/summary/share"; "index.astro" -> "/"
function route(rel: string): string {
  const path = "/" + rel.replace(/^src\/pages\//, "").replace(/\.astro$/, "");
  return path.replace(/\/index$/, "") || "/";
}

const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const usesShell = (rel: string) => read(rel).includes('"@/layouts/AppShell.astro"');
const usesLayout = (rel: string) => read(rel).includes('"@/layouts/Layout.astro"');
const isSignedIn = (rel: string) =>
  APP_NAV.some((item) => route(rel) === item.href || route(rel).startsWith(item.href + "/"));

describe("app shell coverage", () => {
  it("finds the signed-in pages", () => {
    expect(pages.filter(isSignedIn).length).toBeGreaterThanOrEqual(APP_NAV.length + 1);
  });

  it("renders every signed-in page in AppShell and not in the bare Layout", () => {
    for (const rel of pages.filter(isSignedIn)) {
      expect(usesShell(rel), `${rel} imports AppShell`).toBe(true);
      expect(usesLayout(rel), `${rel} does not import Layout`).toBe(false);
    }
  });

  it("keeps the home, auth and shared pages free of the shell", () => {
    const publicPages = pages.filter(
      (rel) => route(rel) === "/" || route(rel).startsWith("/auth/") || route(rel).startsWith("/shared/"),
    );
    expect(publicPages.length).toBeGreaterThan(0);
    for (const rel of publicPages) expect(usesShell(rel), `${rel} must not import AppShell`).toBe(false);
  });

  it('has no "Wróć do panelu" back link left anywhere in src', () => {
    const offenders = walk(join(ROOT, "src"))
      .filter((file) => /\.(astro|tsx?|ts)$/.test(file) && !file.endsWith("app-shell.repo.test.ts"))
      .filter((file) => readFileSync(file, "utf8").includes("Wróć do panelu"))
      .map((file) => relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});
