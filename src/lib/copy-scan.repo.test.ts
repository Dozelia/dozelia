import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { findEnglishCopy } from "./copy-scan";

const ROOT = join(__dirname, "../..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function inScope(file: string): boolean {
  const rel = relative(ROOT, file).split("\\").join("/");
  if (rel.startsWith("src/pages/api/") || rel.startsWith("src/components/ui/")) return false;
  if (/^src\/(pages|layouts)\/.*\.astro$/.test(rel)) return true;
  if (/^src\/components\/.*\.(astro|tsx)$/.test(rel)) return true;
  return /^src\/lib\/(services\/(mealplan|protein|cycle|taper)|drugs|errors|navigation)\.ts$/.test(rel);
}

const files = walk(join(ROOT, "src")).filter(inScope);

describe("repo-wide English copy gate", () => {
  it("scans a non-empty set of files", () => {
    expect(files.length).toBeGreaterThan(15);
  });

  it("finds no English copy in pages, components and display constants", () => {
    const findings = files.flatMap((file) => {
      const kind = file.endsWith(".astro") ? "astro" : file.endsWith(".tsx") ? "tsx" : "ts";
      return findEnglishCopy(readFileSync(file, "utf8"), kind).map(
        (f) => `${relative(ROOT, file)}:${f.line} "${f.word}" in ${JSON.stringify(f.text)}`,
      );
    });
    expect(findings).toEqual([]);
  });
});
