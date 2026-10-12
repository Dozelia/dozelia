import { describe, expect, it } from "vitest";
import { DRUGS, DRUG_CYCLE_RULES } from "@/lib/drugs";
import { CYCLE_DISCLAIMER, doseCycleStatus, LONG_GAP_WARNING, todayInWarsaw } from "@/lib/services/cycle";

const DOSE_DATE = "2026-10-01";

function plusDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

function statusAt(drug: (typeof DRUGS)[number], d: number) {
  return doseCycleStatus({ drug, dose_date: DOSE_DATE }, plusDays(DOSE_DATE, d));
}

describe.each(DRUGS)("doseCycleStatus (%s)", (drug) => {
  const { cycleLengthDays: L, missedDoseWindowDays: W } = DRUG_CYCLE_RULES[drug];

  it("d = 0 is on track, day 1, next due +L", () => {
    expect(statusAt(drug, 0)).toMatchObject({
      state: "on_track",
      cycleDay: 1,
      nextDoseDue: plusDays(DOSE_DATE, L),
      missedDoses: 0,
      longGap: false,
    });
  });

  it("d = L - 1 is the last on-track day", () => {
    expect(statusAt(drug, L - 1)).toMatchObject({ state: "on_track", cycleDay: L });
  });

  it("d = L is due today at day L + 1, never day 1", () => {
    expect(statusAt(drug, L)).toMatchObject({
      state: "due_today",
      cycleDay: L + 1,
      nextDoseDue: plusDays(DOSE_DATE, L),
    });
  });

  it("d = L + 1 is overdue by 1", () => {
    expect(statusAt(drug, L + 1)).toMatchObject({ state: "overdue", overdueByDays: 1 });
  });

  it("d = L + W is overdue by W, the last in-window day", () => {
    expect(statusAt(drug, L + W)).toMatchObject({
      state: "overdue",
      overdueByDays: W,
      windowClosesOn: plusDays(DOSE_DATE, L + W),
      nextDoseDue: plusDays(DOSE_DATE, L),
      missedDoses: 0,
    });
  });

  it("d = L + W + 1 is missed, next due on the usual day", () => {
    expect(statusAt(drug, L + W + 1)).toMatchObject({
      state: "missed",
      missedDoseDate: plusDays(DOSE_DATE, L),
      nextDoseDue: plusDays(DOSE_DATE, 2 * L),
      missedDoses: 1,
      longGap: false,
    });
  });

  it("d = 2L is due today again", () => {
    expect(statusAt(drug, 2 * L)).toMatchObject({ state: "due_today", cycleDay: 2 * L + 1 });
  });

  it("d = 2L + W is overdue with one missed dose", () => {
    expect(statusAt(drug, 2 * L + W)).toMatchObject({ state: "overdue", missedDoses: 1, longGap: false });
  });

  it("d = 2L + W + 1 is missed with a long gap", () => {
    expect(statusAt(drug, 2 * L + W + 1)).toMatchObject({ state: "missed", missedDoses: 2, longGap: true });
  });
});

describe("doseCycleStatus literal cases", () => {
  it("Ozempic 12 days after dose is overdue by 5", () => {
    expect(doseCycleStatus({ drug: "ozempic", dose_date: "2026-10-01" }, "2026-10-13")).toMatchObject({
      state: "overdue",
      overdueByDays: 5,
      windowClosesOn: "2026-10-13",
    });
  });

  it("Mounjaro 12 days after dose is missed, next due 2026-10-15", () => {
    expect(doseCycleStatus({ drug: "mounjaro", dose_date: "2026-10-01" }, "2026-10-13")).toMatchObject({
      state: "missed",
      nextDoseDue: "2026-10-15",
    });
  });

  it("Ozempic 20 days after dose has a long gap", () => {
    expect(doseCycleStatus({ drug: "ozempic", dose_date: "2026-10-01" }, "2026-10-21").longGap).toBe(true);
  });

  it("is due today across the DST change", () => {
    expect(doseCycleStatus({ drug: "ozempic", dose_date: "2026-10-20" }, "2026-10-27").state).toBe("due_today");
  });

  it("clamps a dose dated in the future to day 1", () => {
    expect(doseCycleStatus({ drug: "ozempic", dose_date: "2026-10-10" }, "2026-10-05")).toMatchObject({
      state: "on_track",
      cycleDay: 1,
    });
  });
});

describe("doseCycleStatus after an edit changes the latest dose", () => {
  it("follows the dose that becomes the latest", () => {
    const doses = [
      { id: "a", drug: "ozempic" as const, dose_date: "2026-03-01" },
      { id: "b", drug: "mounjaro" as const, dose_date: "2026-03-08" },
    ];
    const latest = (list: typeof doses) => [...list].sort((x, y) => y.dose_date.localeCompare(x.dose_date))[0];
    expect(latest(doses).id).toBe("b");

    const edited = doses.map((d) => (d.id === "b" ? { ...d, dose_date: "2026-02-20" } : d));
    const after = latest(edited);
    expect(after).toMatchObject({ drug: "ozempic", dose_date: "2026-03-01" });
    expect(doseCycleStatus(after, "2026-03-10")).toMatchObject({
      state: "overdue",
      cycleDay: 10,
      overdueByDays: 2,
      nextDoseDue: "2026-03-08",
    });
  });
});

describe("doseCycleStatus after an older dose is moved forward", () => {
  it("makes the older dose the source of the cycle day", () => {
    const doses = [
      { id: "a", drug: "ozempic" as const, dose_date: "2026-03-01" },
      { id: "b", drug: "mounjaro" as const, dose_date: "2026-02-20" },
    ];
    const latest = (list: typeof doses) => [...list].sort((x, y) => y.dose_date.localeCompare(x.dose_date))[0];
    const before = latest(doses);
    expect(before.id).toBe("a");

    const edited = doses.map((d) => (d.id === "b" ? { ...d, dose_date: "2026-03-05" } : d));
    const after = latest(edited);
    expect(after.id).toBe("b");
    expect(after.drug).not.toBe(before.drug);
    expect(doseCycleStatus(after, "2026-03-10")).toMatchObject({
      state: "on_track",
      cycleDay: 6,
      nextDoseDue: "2026-03-12",
    });
  });
});

describe("todayInWarsaw", () => {
  it("returns the next calendar day when Warsaw is past midnight", () => {
    expect(todayInWarsaw(new Date("2026-10-05T22:30:00Z"))).toBe("2026-10-06");
  });
});

describe("cycle disclaimers", () => {
  it("pins the required informational-only notice wording", () => {
    expect(CYCLE_DISCLAIMER.heading).toBe("Tylko informacyjnie — to nie jest porada medyczna.");
    expect(CYCLE_DISCLAIMER.body).toBe("Postępuj zgodnie z zaleceniami lekarza, który przepisał lek.");
  });

  it("pins the long-gap warning wording", () => {
    expect(LONG_GAP_WARNING).toBe(
      "Pominięto kilka dawek. Skonsultuj się z lekarzem przed wznowieniem — dawka może wymagać dostosowania.",
    );
  });
});
