import { describe, expect, it } from "vitest";
import { PROTEIN_RULE, proteinGoalForWeight } from "./protein";

describe("PROTEIN_RULE", () => {
  it("pins the rule and reference values", () => {
    expect(PROTEIN_RULE.gramsPerKg).toBe(1.2);
    expect(PROTEIN_RULE.referenceIntake.gramsPerKg).toBe(0.83);
  });

  it("pins the source URLs", () => {
    expect(PROTEIN_RULE.source.url).toBe("https://pmc.ncbi.nlm.nih.gov/articles/PMC12264624/");
    expect(PROTEIN_RULE.referenceIntake.source.url).toBe("https://www.pzh.gov.pl/bialko/");
  });
});

describe("proteinGoalForWeight", () => {
  it.each([
    [50, 60],
    [70, 84],
    [82.5, 99],
    [100, 120],
    [150, 180],
  ])("%s kg -> %s g", (weight, goal) => {
    expect(proteinGoalForWeight(weight)).toBe(goal);
  });
});
