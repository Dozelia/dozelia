import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findHardCodedColors } from "./color-scan";

const ROOT = join(__dirname, "../..");

export const DASHBOARD_FILES = [
  "src/pages/dashboard.astro",
  "src/layouts/Layout.astro",
  "src/components/Banner.astro",
  "src/components/DoseLogForm.astro",
  "src/components/ui/button.tsx",
  "src/components/ui/card.tsx",
  "src/components/ui/alert.tsx",
  "src/components/ui/input.tsx",
];

describe("dashboard hard-coded colour gate", () => {
  it("scans files that exist", () => {
    for (const file of DASHBOARD_FILES) {
      expect(existsSync(join(ROOT, file)), file).toBe(true);
    }
  });

  it("finds no hard-coded colours on the dashboard", () => {
    const findings = DASHBOARD_FILES.flatMap((file) =>
      findHardCodedColors(readFileSync(join(ROOT, file), "utf8")).map((f) => `${file}:${f.line} ${f.match}`),
    );
    expect(findings).toEqual([]);
  });

  it("lists every shared ui component the dashboard files import", () => {
    const imported = new Set<string>();
    for (const file of DASHBOARD_FILES) {
      const src = readFileSync(join(ROOT, file), "utf8");
      for (const m of src.matchAll(/from\s+"@\/components\/ui\/([\w-]+)"/g))
        imported.add(`src/components/ui/${m[1]}.tsx`);
    }
    for (const file of imported) expect(DASHBOARD_FILES, file).toContain(file);
  });
});
