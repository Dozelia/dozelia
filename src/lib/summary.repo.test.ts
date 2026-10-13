import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(join(__dirname, "../pages/summary.astro"), "utf8");

// Pins the required "does not replace a doctor" notice on the printable summary (lessons: pin disclaimer wording).
describe("doctor summary page", () => {
  it("renders the meal-plan disclaimer from its constant", () => {
    expect(page).toContain("MEAL_PLAN_DISCLAIMER");
    expect(page).toContain("{MEAL_PLAN_DISCLAIMER.heading}");
    expect(page).toContain("{MEAL_PLAN_DISCLAIMER.body}");
  });
});
