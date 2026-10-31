import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, parseOklch } from "./contrast";

const css = readFileSync("src/styles/global.css", "utf8");

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("\n}", start));
}

function token(blockText: string, name: string) {
  const raw = new RegExp(`${name}:\\s*([^;]+);`).exec(blockText)?.[1] ?? "";
  const parsed = parseOklch(raw);
  if (!parsed) throw new Error(`${name} is not an oklch value: ${raw}`);
  return parsed;
}

describe("chart colour tokens", () => {
  for (const name of ["--chart-line", "--chart-grid", "--chart-axis"]) {
    it(`defines ${name} in the light and dark themes`, () => {
      expect(block(":root")).toContain(`${name}:`);
      expect(block(".dark")).toContain(`${name}:`);
    });
  }

  it("maps all three tokens in @theme inline", () => {
    const theme = block("@theme inline");
    for (const name of ["line", "grid", "axis"]) {
      expect(theme).toContain(`--color-chart-${name}: var(--chart-${name});`);
    }
  });

  // --chart-grid is decorative (every plotted value is also written as text), so it has no contrast floor.
  for (const [theme, selector] of [
    ["light", ":root"],
    ["dark", ".dark"],
  ] as const) {
    it(`keeps the axis labels at 4.5:1 and the line at 3:1 on the card (${theme})`, () => {
      const b = block(selector);
      const card = token(b, "--card");
      expect(contrastRatio(token(b, "--chart-axis"), card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(token(b, "--chart-line"), card)).toBeGreaterThanOrEqual(3);
    });
  }
});
