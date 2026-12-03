import { describe, expect, it } from "vitest";
import { filterMeals, mealPhaseForCycleDay, MEAL_PHASE_LABELS, MEAL_PLAN_DISCLAIMER } from "@/lib/services/mealplan";
import type { DietaryExclusion, Meal, MealPhase } from "@/types";

const PHASES: MealPhase[] = ["post_injection", "mid_cycle", "pre_next_dose"];
const ALL_TAGS: DietaryExclusion[] = ["lactose_intolerance", "vegetarian", "vegan", "gluten_free"];

function meal(id: string, protein_g: number, nausea_friendly: boolean, tags: DietaryExclusion[] = []): Meal {
  return { id, name: id, protein_g, description: "", dietary_tags: tags, nausea_friendly };
}

const ids = (meals: Meal[]) => meals.map((m) => m.id);

describe("mealPhaseForCycleDay", () => {
  it.each([
    [1, "post_injection"],
    [2, "post_injection"],
    [3, "mid_cycle"],
    [5, "mid_cycle"],
    [6, "pre_next_dose"],
    [7, "pre_next_dose"],
    [8, "pre_next_dose"],
    [15, "pre_next_dose"],
  ])("day %i -> %s", (day, phase) => {
    expect(mealPhaseForCycleDay(day)).toBe(phase);
  });
});

describe("filterMeals phase rule", () => {
  const low = meal("low19.5", 19.5, true);
  const nauseaOk = meal("p20-nausea", 20, true);
  const plain = meal("p20-plain", 20, false);
  const catalogue = [low, nauseaOk, plain];

  it("post_injection drops 19.5 g, keeps 20 g with or without nausea_friendly", () => {
    expect(ids(filterMeals(catalogue, [], false, "post_injection"))).toEqual(["p20-nausea", "p20-plain"]);
  });

  it("mid_cycle keeps a 20 g non-nausea meal and drops 19 g", () => {
    const result = filterMeals([meal("p19", 19, true), plain], [], false, "mid_cycle");
    expect(ids(result)).toEqual(["p20-plain"]);
  });

  it("pre_next_dose returns everything that passes exclusions", () => {
    expect(ids(filterMeals(catalogue, [], false, "pre_next_dose"))).toEqual(ids(catalogue));
    const vegan = meal("vegan", 5, false, ["vegan"]);
    expect(ids(filterMeals([...catalogue, vegan], ["vegan"], false, "pre_next_dose"))).toEqual(["vegan"]);
  });
});

describe("filterMeals composition", () => {
  const catalogue = [
    meal("low", 10, true, ["vegan"]),
    meal("nausea20", 25, true, ["vegan"]),
    meal("plain20", 25, false, ["vegan"]),
    meal("meat", 30, true),
  ];

  it.each(["post_injection", "mid_cycle"] as MealPhase[])(
    "%s + nausea keeps only nausea-friendly meals >= 20 g",
    (phase) => {
      expect(ids(filterMeals(catalogue, [], true, phase))).toEqual(["nausea20", "meat"]);
    },
  );

  it.each(PHASES)("%s still applies exclusions", (phase) => {
    expect(ids(filterMeals(catalogue, ["vegan"], false, phase))).not.toContain("meat");
  });
});

// FR-006/FR-008: the plan respects every exclusion in the profile at once, not just one of them.
describe("filterMeals with two exclusions", () => {
  const catalogue = [
    meal("vegan-only", 30, true, ["vegan"]),
    meal("gluten-free-only", 30, true, ["gluten_free"]),
    meal("vegan-and-gluten-free", 30, true, ["vegan", "gluten_free"]),
  ];

  it.each(PHASES.flatMap((phase) => [false, true].map((nausea) => [phase, nausea] as const)))(
    "%s (nausea %s) keeps only the meal that satisfies both vegan and gluten_free",
    (phase, nausea) => {
      expect(ids(filterMeals(catalogue, ["vegan", "gluten_free"], nausea, phase))).toEqual(["vegan-and-gluten-free"]);
    },
  );
});

describe("filterMeals never-empty guard", () => {
  const koktajl = meal("koktajl", 30, true, ALL_TAGS);

  it.each(PHASES)("all-tags nausea-friendly 30 g meal survives %s for every nausea x exclusion combo", (phase) => {
    for (const nausea of [false, true]) {
      expect(filterMeals([koktajl], ALL_TAGS, nausea, phase)).toHaveLength(1);
    }
  });

  it("vegan profile keeps more than one meal in post_injection without nausea toggle", () => {
    const set = [
      koktajl,
      meal("lentils", 24, false, ["vegan"]),
      meal("tofu", 22, false, ["vegan"]),
      meal("soup", 6, true, ["vegan"]),
    ];
    expect(filterMeals(set, ["vegan"], false, "post_injection").length).toBeGreaterThan(1);
  });
});

describe("MEAL_PLAN_DISCLAIMER", () => {
  it("pins the required meal-plan notice wording", () => {
    expect(MEAL_PLAN_DISCLAIMER.heading).toBe("Tylko informacyjnie — to nie jest porada medyczna.");
    expect(MEAL_PLAN_DISCLAIMER.body).toBe(
      "Ten plan posiłków nie zastępuje porady dietetyka ani lekarza. Propozycje posiłków według fazy cyklu mają charakter ogólny i nie zostały zweryfikowane przez dietetyka. Stosuj się do zaleceń lekarza, który przepisał lek, oraz dietetyka.",
    );
  });
});

describe("MEAL_PHASE_LABELS", () => {
  it("pins the Polish phase labels", () => {
    expect(MEAL_PHASE_LABELS).toEqual({
      post_injection: { label: "Po wstrzyknięciu", days: "dni 1–2" },
      mid_cycle: { label: "Środek cyklu", days: "dni 3–5" },
      pre_next_dose: { label: "Przed kolejną dawką", days: "dni 6–7+" },
    });
  });
});
