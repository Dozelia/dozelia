import { describe, expect, it } from "vitest";
import { todayInWarsaw } from "./cycle";
import { NAUSEA_WINDOW_DAYS, NauseaToggleSchema, isNauseaToday, nauseaDaysAfterDose } from "./nausea";

describe("NauseaToggleSchema", () => {
  it.each([
    ["1", true],
    ["0", false],
    [null, false],
    [undefined, false],
  ])("accepts %s", (input, expected) => {
    expect(NauseaToggleSchema.parse(input)).toBe(expected);
  });

  it.each(["2", "true", "on", ""])("refuses %j with nausea_invalid", (input) => {
    const result = NauseaToggleSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("nausea_invalid");
  });
});

describe("isNauseaToday", () => {
  it("is false without rows", () => {
    expect(isNauseaToday([])).toBe(false);
    expect(isNauseaToday(null)).toBe(false);
    expect(isNauseaToday(undefined)).toBe(false);
  });

  it("is true with a row", () => {
    expect(isNauseaToday([{ day_date: "2026-10-12" }])).toBe(true);
  });
});

describe("the saved day", () => {
  it("is the Warsaw date: 23:30 UTC in summer is already the next day", () => {
    expect(todayInWarsaw(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
  });

  it("is the Warsaw date: 23:30 UTC in winter is already the next day", () => {
    expect(todayInWarsaw(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("nauseaDaysAfterDose", () => {
  const today = "2026-10-20";

  it("returns 0 with no nausea and an empty map without doses", () => {
    expect(nauseaDaysAfterDose([{ id: "a", dose_date: "2026-10-10" }], [], today).get("a")).toBe(0);
    expect(nauseaDaysAfterDose([], ["2026-10-10"], today).size).toBe(0);
  });

  it("counts the dose date but not the next dose's date", () => {
    const doses = [
      { id: "new", dose_date: "2026-10-12" },
      { id: "old", dose_date: "2026-10-08" },
    ];
    const counts = nauseaDaysAfterDose(doses, ["2026-10-08", "2026-10-11", "2026-10-12"], today);
    expect(counts.get("old")).toBe(2);
    expect(counts.get("new")).toBe(1);
  });

  it("gives the same result for unsorted input", () => {
    const doses = [
      { id: "new", dose_date: "2026-10-12" },
      { id: "old", dose_date: "2026-10-08" },
    ];
    const dates = ["2026-10-08", "2026-10-11", "2026-10-12"];
    const sorted = nauseaDaysAfterDose([...doses].reverse(), [...dates].reverse(), today);
    const plain = nauseaDaysAfterDose(doses, dates, today);
    expect([...sorted].sort()).toEqual([...plain].sort());
  });

  it("caps the window at 7 days when there is no next dose", () => {
    expect(NAUSEA_WINDOW_DAYS).toBe(7);
    const doses = [{ id: "a", dose_date: "2026-10-01" }];
    // day 7 after (10-08) is excluded, day 6 after (10-07) is included
    expect(nauseaDaysAfterDose(doses, ["2026-10-07", "2026-10-08"], today).get("a")).toBe(1);
  });

  it("caps the window at a gap longer than the cap before the next dose", () => {
    const doses = [
      { id: "new", dose_date: "2026-10-18" },
      { id: "old", dose_date: "2026-10-01" },
    ];
    expect(nauseaDaysAfterDose(doses, ["2026-10-09", "2026-10-05"], today).get("old")).toBe(1);
  });

  it("caps the last dose by today", () => {
    const doses = [{ id: "a", dose_date: "2026-10-19" }];
    expect(nauseaDaysAfterDose(doses, ["2026-10-19", "2026-10-20", "2026-10-21"], today).get("a")).toBe(2);
  });

  it("gives doses on one date the same window and count", () => {
    const doses = [
      { id: "a", dose_date: "2026-10-10" },
      { id: "b", dose_date: "2026-10-10" },
    ];
    const counts = nauseaDaysAfterDose(doses, ["2026-10-10", "2026-10-11"], today);
    expect(counts.get("a")).toBe(2);
    expect(counts.get("b")).toBe(2);
  });
});
