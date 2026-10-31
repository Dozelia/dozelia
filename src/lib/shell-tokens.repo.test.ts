import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/global.css", "utf8");

function block(selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("\n}", start));
}

describe("shell tokens", () => {
  it("defines --elevation in the light and dark themes", () => {
    expect(block(":root")).toContain("--elevation:");
    expect(block(".dark")).toContain("--elevation:");
  });

  it("maps --elevation to shadow-elevation in @theme inline", () => {
    expect(block("@theme inline")).toContain("--shadow-elevation: var(--elevation);");
  });

  it("defines the caption size and the shell breakpoint in @theme", () => {
    const theme = block("@theme");
    expect(theme).toContain("--text-caption:");
    expect(theme).toContain("--breakpoint-shell:");
  });

  it("keeps Tailwind from scanning context/", () => {
    expect(css.split("\n")).toContain('@source not "../../context";');
  });
});
