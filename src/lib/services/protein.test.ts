import { describe, expect, it } from "vitest";
import { PROTEIN_GUARD, PROTEIN_RULE, proteinGoalForWeight, proteinTargetForWeight } from "./protein";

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

describe("PROTEIN_GUARD", () => {
  it("pins thresholds", () => {
    expect(PROTEIN_GUARD.minWeightKg).toBe(50);
    expect(PROTEIN_GUARD.maxGramsPerKg).toBe(2.0);
  });

  it("pins the user-facing wording", () => {
    expect(PROTEIN_GUARD.lowWeightMessage).toBe(
      "We do not show a protein goal or protein-based meal suggestions for a body weight below 50 kg. Please talk to your doctor or dietitian about how much protein is right for you.",
    );
    expect(PROTEIN_GUARD.capNote).toBe("This goal is capped at 2.0 g of protein per kg of your body weight.");
  });
});

describe("proteinTargetForWeight", () => {
  it.each([30, 45, 49.9])("withholds the target at %s kg", (weight) => {
    expect(proteinTargetForWeight(weight)).toEqual({
      kind: "withheld",
      reason: "low_weight",
      message: PROTEIN_GUARD.lowWeightMessage,
    });
  });

  it.each([
    [50, 60],
    [70, 84],
    [82.5, 99],
    [100, 120],
    [150, 180],
  ])("%s kg -> goal %s g, not capped", (weight, grams) => {
    expect(proteinTargetForWeight(weight)).toEqual({ kind: "goal", grams, capped: false });
    expect(grams).toBe(proteinGoalForWeight(weight));
  });

  it("caps at 2.0 g/kg when the rate is higher", () => {
    expect(proteinTargetForWeight(80, 2.5)).toEqual({ kind: "goal", grams: 160, capped: true });
  });

  it("floors the cap so it never exceeds 2.0 g/kg", () => {
    expect(proteinTargetForWeight(50.3, 2.5)).toEqual({ kind: "goal", grams: 100, capped: true });
  });

  it("does not flag a goal exactly at the bound as capped", () => {
    expect(proteinTargetForWeight(80, 2.0)).toEqual({ kind: "goal", grams: 160, capped: false });
  });
});
