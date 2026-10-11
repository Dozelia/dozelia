import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findHardCodedColors, partitionByAllowList, type ColorAllowEntry } from "./color-scan";

const ROOT = join(__dirname, "../..");

/**
 * Accepted literal colours. Each entry needs `file`, `match`, an exact `count` and a `reason` of at least
 * 10 characters, plus a matching line in the change's `decisions.md`. A false positive (e.g. a brand-mandated
 * logo colour) goes here, never into a gate edit or a skipped test. Empty today: no literal colour is legitimate.
 */
const COLOR_ALLOW_LIST: readonly ColorAllowEntry[] = [];

const KNOWN_SCREEN_FILES = [
  "src/pages/dashboard.astro",
  "src/layouts/Layout.astro",
  "src/components/Banner.astro",
  "src/components/DoseLogForm.astro",
  "src/components/ui/button.tsx",
  "src/components/ui/card.tsx",
  "src/components/ui/alert.tsx",
  "src/components/ui/input.tsx",
];

function walk(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return walk(path);
    return /\.(astro|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const SCANNED_FILES = walk("src").sort();

const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

const allFindings = () =>
  SCANNED_FILES.flatMap((file) => findHardCodedColors(read(file)).map((f) => ({ file, line: f.line, match: f.match })));

describe("hard-coded colour gate over every screen and component", () => {
  it("walks the whole tree, not an empty or partial set", () => {
    for (const file of KNOWN_SCREEN_FILES) expect(SCANNED_FILES, file).toContain(file);
    for (const dir of ["src/pages/", "src/layouts/", "src/components/"]) {
      expect(
        SCANNED_FILES.some((f) => f.startsWith(dir)),
        dir,
      ).toBe(true);
    }
    const uiFiles = readdirSync(join(ROOT, "src/components/ui")).filter((f) => /\.(astro|tsx)$/.test(f));
    for (const file of uiFiles) expect(SCANNED_FILES, file).toContain(`src/components/ui/${file}`);
    for (const file of SCANNED_FILES) {
      for (const m of read(file).matchAll(/from\s+"@\/components\/ui\/([\w-]+)"/g)) {
        expect(
          SCANNED_FILES.some((f) => f === `src/components/ui/${m[1]}.tsx` || f === `src/components/ui/${m[1]}.astro`),
          `${file} imports ${m[1]}`,
        ).toBe(true);
      }
    }
  });

  it("finds no hard-coded colour outside the allow-list", () => {
    const { blocked } = partitionByAllowList(allFindings(), COLOR_ALLOW_LIST);
    expect(blocked.map((f) => `${f.file}:${f.line} ${f.match}`)).toEqual([]);
  });

  it("keeps every allow-list entry justified, current and exact", () => {
    for (const entry of COLOR_ALLOW_LIST) {
      expect(entry.reason.trim().length, `${entry.file} ${entry.match} needs a reason`).toBeGreaterThanOrEqual(10);
      expect(existsSync(join(ROOT, entry.file)), `${entry.file} no longer exists`).toBe(true);
    }
    const { unusedEntries } = partitionByAllowList(allFindings(), COLOR_ALLOW_LIST);
    expect(unusedEntries.map((e) => `${e.file} ${e.match} x${e.count}`)).toEqual([]);
  });

  it("uses warning only as a solid fill, never as a text colour or tint", () => {
    const banned = [
      /text-warning(?![\w-])/g,
      /\b[\w:-]*warning\/\d+/g,
      /(?<![-\w])color:\s*var\(--warning\)/g,
      /(?<![-\w])color:\s*color-mix\([^;]*--warning/g,
    ];
    const findings = SCANNED_FILES.flatMap((file) =>
      read(file)
        .split("\n")
        .flatMap((line, index) =>
          banned.flatMap((pattern) => [...line.matchAll(pattern)].map((m) => `${file}:${index + 1} ${m[0]}`)),
        ),
    );
    expect(findings).toEqual([]);
  });
});
