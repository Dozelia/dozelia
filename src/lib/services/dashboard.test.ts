// Characterization of the dashboard load step: today's result for the happy path and for each single failed read.
// The oracle is the page's recorded fallbacks, not a new requirement.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createClient } from "@/lib/supabase";
import { expectLoggedCode, spyOnConsoleError, stub, TEST_USER_ID, type FilterMatcher } from "@/test/route-harness";
import type { Dose, Meal } from "@/types";
import { DOSE_HISTORY_LIMIT } from "./doses";
import { dashboardVisibility, loadDashboard, type DashboardFailures } from "./dashboard";

type Client = NonNullable<ReturnType<typeof createClient>>;

const TODAY = "2026-10-20";
// A distinct code per read, so a logged code names the read that failed.
function failure(code: string) {
  return { code, message: "internal error" };
}

const PROFILE = {
  weight: 80,
  goal_weight: 70,
  dietary_exclusions: ["gluten_free"],
  doctor_advised_different_protein: true,
};
const NEW_DOSE: Dose = { id: "dose-new", drug: "ozempic", dose_date: "2026-10-12" };
const OLD_DOSE: Dose = { id: "dose-old", drug: "ozempic", dose_date: "2026-10-08" };
const MEALS: Meal[] = [
  {
    id: "meal-1",
    name: "Omlet",
    protein_g: 20,
    description: "Jajka",
    dietary_tags: [],
    nausea_friendly: true,
  },
];
const WEIGHT_LOG = { entry_date: "2026-10-15", weight_kg: 78.5 };

// The two doses reads differ only by their limit, the two nausea_days reads by eq vs gte on day_date.
const latestDose: FilterMatcher = (filters) => filters.some(([name, value]) => name === "limit" && value === 1);
const doseHistory: FilterMatcher = (filters) =>
  filters.some(([name, value]) => name === "limit" && value === DOSE_HISTORY_LIMIT + 1);
const nauseaToday: FilterMatcher = (filters) =>
  filters.some(([name, column]) => name === "eq" && column === "day_date");
const nauseaSince: FilterMatcher = (filters) =>
  filters.some(([name, column]) => name === "gte" && column === "day_date");

const NONE_FAILED: DashboardFailures = {
  profile: false,
  dose: false,
  meals: false,
  history: false,
  nausea: false,
  weight: false,
};
// Every read succeeded, with a weight and a dose: today's page shows the plan, not the weight prompt.
const ALL_SHOWN = {
  showLoadFailedAlert: false,
  showWeightPrompt: false,
  showPlan: true,
  showMealList: true,
  showHistory: true,
};

function load() {
  return loadDashboard(stub.client as unknown as Client, TEST_USER_ID, TODAY);
}

// Realistic answers for every read: single reads answer an object, list reads an array.
beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
  stub.rows("profiles", "select", PROFILE);
  stub.rows("doses", "select", NEW_DOSE, latestDose);
  stub.rows("doses", "select", [NEW_DOSE, OLD_DOSE], doseHistory);
  stub.rows("meals", "select", MEALS);
  stub.rows("nausea_days", "select", [{ day_date: TODAY }], nauseaToday);
  stub.rows(
    "nausea_days",
    "select",
    [{ day_date: "2026-10-08" }, { day_date: "2026-10-11" }, { day_date: "2026-10-12" }, { day_date: TODAY }],
    nauseaSince,
  );
  stub.rows("weight_entries", "select", WEIGHT_LOG);
});

describe("loadDashboard", () => {
  it("returns every value when all reads succeed", async () => {
    const log = spyOnConsoleError();

    const { failed, ...data } = await load();

    expect(data).toEqual({
      weight: 78.5,
      weightEntryDate: "2026-10-15",
      dietaryExclusions: ["gluten_free"],
      doctorAdvisedDifferentProtein: true,
      dose: NEW_DOSE,
      meals: MEALS,
      doseHistory: [NEW_DOSE, OLD_DOSE],
      historyTruncated: false,
      nausea: true,
      // Old dose: 2026-10-08..10-11 (day before the next dose) = 2 days; new dose: 10-12..10-18 = 1 day.
      nauseaCounts: new Map([
        ["dose-new", 1],
        ["dose-old", 2],
      ]),
    });
    expect(stub.calls.find((call) => call.table === "profiles")?.filters).toContainEqual(["eq", "id", TEST_USER_ID]);
    expect(stub.calls.find((call) => nauseaSince(call.filters))?.filters).toContainEqual([
      "gte",
      "day_date",
      OLD_DOSE.dose_date,
    ]);
    expect(log).not.toHaveBeenCalled();
    expect(failed).toEqual(NONE_FAILED);
  });

  it("profile fails: weight null and no exclusions when the weight log is empty", async () => {
    stub.fail("profiles", "select", failure("P0001"));
    stub.rows("weight_entries", "select", null);
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.weight).toBeNull();
    expect(data.weightEntryDate).toBeNull();
    expect(data.dietaryExclusions).toEqual([]);
    expect(data.doctorAdvisedDifferentProtein).toBe(false);
    expect(data.dose).toEqual(NEW_DOSE);
    expectLoggedCode(log, "P0001");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, profile: true });
    expect(dashboardVisibility(data)).toEqual({
      ...ALL_SHOWN,
      showLoadFailedAlert: true,
      showWeightPrompt: false,
      showPlan: false,
    });
  });

  it("latest dose fails: dose null", async () => {
    stub.fail("doses", "select", failure("P0002"), latestDose);
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.dose).toBeNull();
    expect(data.doseHistory).toEqual([NEW_DOSE, OLD_DOSE]);
    expectLoggedCode(log, "P0002");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, dose: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true, showPlan: false });
  });

  it("meals fail: meals empty", async () => {
    stub.fail("meals", "select", failure("P0003"));
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.meals).toEqual([]);
    expect(data.dose).toEqual(NEW_DOSE);
    expectLoggedCode(log, "P0003");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, meals: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true, showMealList: false });
  });

  it("history fails: empty history and nauseaCounts null", async () => {
    stub.fail("doses", "select", failure("P0004"), doseHistory);
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.doseHistory).toEqual([]);
    expect(data.historyTruncated).toBe(false);
    expect(data.nauseaCounts).toBeNull();
    expect(data.dose).toEqual(NEW_DOSE);
    expectLoggedCode(log, "P0004");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, history: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true, showHistory: false });
  });

  it("nausea today fails: nausea false", async () => {
    stub.fail("nausea_days", "select", failure("P0005"), nauseaToday);
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.nausea).toBe(false);
    expect(data.nauseaCounts).not.toBeNull();
    expectLoggedCode(log, "P0005");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, nausea: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true });
  });

  it("weight log fails: the profile weight is used", async () => {
    stub.fail("weight_entries", "select", failure("P0006"));
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.weight).toBe(80);
    expect(data.weightEntryDate).toBeNull();
    expectLoggedCode(log, "P0006");
    expect(log).toHaveBeenCalledTimes(1);
    expect(data.failed).toEqual({ ...NONE_FAILED, weight: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true });
  });

  it("profile fails while the weight log succeeds: plan hidden although a weight is known", async () => {
    stub.fail("profiles", "select", failure("P0001"));
    spyOnConsoleError();

    const data = await load();

    expect(data.weight).toBe(78.5);
    expect(data.dose).toEqual(NEW_DOSE);
    expect(data.failed).toEqual({ ...NONE_FAILED, profile: true });
    expect(dashboardVisibility(data)).toEqual({ ...ALL_SHOWN, showLoadFailedAlert: true, showPlan: false });
  });

  it("an empty result is not a failure", async () => {
    stub.rows("profiles", "select", null);
    stub.rows("doses", "select", null, latestDose);
    stub.rows("doses", "select", [], doseHistory);
    stub.rows("meals", "select", []);
    stub.rows("nausea_days", "select", [], nauseaToday);
    stub.rows("weight_entries", "select", null);
    const log = spyOnConsoleError();

    const data = await load();

    expect(data.failed).toEqual(NONE_FAILED);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("dashboardVisibility", () => {
  it("with no failure, follows today's rules: weight prompt without a weight, plan with a dose and a weight", () => {
    const dose = NEW_DOSE;
    for (const [weight, d] of [
      [80, dose],
      [80, null],
      [null, dose],
      [null, null],
    ] as const) {
      expect(dashboardVisibility({ weight, dose: d, failed: NONE_FAILED })).toEqual({
        showLoadFailedAlert: false,
        showWeightPrompt: weight === null,
        showPlan: d !== null && weight !== null,
        showMealList: true,
        showHistory: true,
      });
    }
  });
});
