import { describe, expect, it } from "vitest";
import {
  PROTEIN_CARD_NOTES,
  PROTEIN_GUARD,
  PROTEIN_OPT_OUT,
  PROTEIN_RULE,
  proteinBasisText,
  proteinGoalForWeight,
  proteinTargetForProfile,
  proteinTargetForWeight,
} from "./protein";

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
      "Nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku przy masie ciała poniżej 50 kg. Porozmawiaj z lekarzem lub dietetykiem o tym, ile białka jest dla Ciebie odpowiednie.",
    );
    expect(PROTEIN_GUARD.capNote).toBe("Ten cel jest ograniczony do 2,0 g białka na kg Twojej masy ciała.");
  });
});

describe("PROTEIN_CARD_NOTES", () => {
  it("pins the protein card disclaimer wording", () => {
    expect(PROTEIN_CARD_NOTES.adjustedWeight).toBe(
      "Źródła opierają ten cel na skorygowanej masie ciała osób z otyłością; ta aplikacja używa Twojej rzeczywistej masy ciała.",
    );
    expect(PROTEIN_CARD_NOTES.notReviewed).toBe(
      "To ogólne wskazówki z opublikowanych źródeł. Nie zostały zweryfikowane przez dietetyka.",
    );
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

describe("PROTEIN_OPT_OUT", () => {
  it("pins the setting label, consent statement and message wording", () => {
    expect(PROTEIN_OPT_OUT.settingLabel).toBe(
      "Mój lekarz zalecił inne spożycie białka (na przykład z powodu choroby nerek)",
    );
    expect(PROTEIN_OPT_OUT.consentStatement).toBe(
      "Przechowujemy tę odpowiedź wyłącznie po to, aby ukryć cel białkowy. Możesz ją zmienić w dowolnym momencie.",
    );
    expect(PROTEIN_OPT_OUT.doctorAdvisedMessage).toBe(
      "Z Twojej odpowiedzi wynika, że lekarz zalecił inne spożycie białka, więc nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku. Postępuj zgodnie z zaleceniami lekarza lub dietetyka dotyczącymi tego, ile białka jest dla Ciebie odpowiednie.",
    );
  });
});

describe("proteinTargetForProfile", () => {
  const withheld = {
    kind: "withheld",
    reason: "doctor_advised",
    message: PROTEIN_OPT_OUT.doctorAdvisedMessage,
  };

  it.each([45, 50, 70, 150])("withholds at %s kg when the flag is on", (weightKg) => {
    expect(proteinTargetForProfile({ weightKg, doctorAdvisedDifferentProtein: true })).toEqual(withheld);
  });

  it("withholds with a cap-triggering rate when the flag is on", () => {
    expect(proteinTargetForProfile({ weightKg: 80, doctorAdvisedDifferentProtein: true }, 2.5)).toEqual(withheld);
  });

  it.each([45, 49.9, 50, 82.5])("equals proteinTargetForWeight at %s kg when the flag is off", (weightKg) => {
    expect(proteinTargetForProfile({ weightKg, doctorAdvisedDifferentProtein: false })).toEqual(
      proteinTargetForWeight(weightKg),
    );
  });

  it("equals proteinTargetForWeight with a cap-triggering rate when the flag is off", () => {
    expect(proteinTargetForProfile({ weightKg: 80, doctorAdvisedDifferentProtein: false }, 2.5)).toEqual(
      proteinTargetForWeight(80, 2.5),
    );
  });
});

describe("proteinBasisText", () => {
  it("keeps the profile wording without an entry date", () => {
    expect(proteinBasisText(82.5, null, "2026-10-12")).toBe("1,2 g białka na kg Twojej masy ciała (82,5 kg).");
  });

  it("adds the entry date for a log weight in the current year", () => {
    expect(proteinBasisText(82.5, "2026-10-12", "2026-10-13")).toBe(
      "1,2 g białka na kg Twojej masy ciała (82,5 kg, wpis z 12 października).",
    );
  });

  it("adds the year for an entry from a previous year", () => {
    expect(proteinBasisText(82.5, "2025-10-12", "2026-01-05")).toBe(
      "1,2 g białka na kg Twojej masy ciała (82,5 kg, wpis z 12 października 2025).",
    );
  });
});
