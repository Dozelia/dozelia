import { describe, expect, it } from "vitest";
import { todayInWarsaw } from "./cycle";
import { NauseaToggleSchema, isNauseaToday } from "./nausea";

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
