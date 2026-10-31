import { describe, expect, it } from "vitest";
import { contrastRatio, parseOklch } from "./contrast";

function oklch(value: string): [number, number, number] {
  const parsed = parseOklch(value);
  if (!parsed) throw new Error(value);
  return parsed;
}

describe("contrast", () => {
  it("white against black is 21:1", () => {
    expect(contrastRatio([1, 0, 0], [0, 0, 0])).toBeCloseTo(21, 1);
  });

  it("a colour against itself is 1:1", () => {
    const c = oklch("oklch(0.46 0.07 195)");
    expect(contrastRatio(c, c)).toBeCloseTo(1, 5);
  });

  it("does not depend on argument order", () => {
    const a = oklch("oklch(0.46 0.025 205)");
    const b = oklch("oklch(1 0 0)");
    expect(contrastRatio(a, b)).toBeCloseTo(contrastRatio(b, a), 10);
  });

  it("parses oklch values and ignores alpha", () => {
    expect(parseOklch("oklch(0.8 0.1 190)")).toEqual([0.8, 0.1, 190]);
    expect(parseOklch("oklch(0.8 0.1 190 / 0.5)")).toEqual([0.8, 0.1, 190]);
  });

  it("rejects a hex value", () => {
    expect(parseOklch("#ffffff")).toBeNull();
  });
});
