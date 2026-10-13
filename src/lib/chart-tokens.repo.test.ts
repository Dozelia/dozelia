import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/global.css", "utf8");

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("\n}", start));
}

describe("chart colour tokens", () => {
  for (const token of ["--chart-line", "--chart-grid"]) {
    it(`defines ${token} in the light and dark themes`, () => {
      expect(block(":root")).toContain(`${token}:`);
      expect(block(".dark")).toContain(`${token}:`);
    });
  }

  it("maps both tokens in @theme inline", () => {
    const theme = block("@theme inline");
    expect(theme).toContain("--color-chart-line: var(--chart-line);");
    expect(theme).toContain("--color-chart-grid: var(--chart-grid);");
  });
});
