import { afterEach, describe, expect, it, vi } from "vitest";
import { todayInWarsaw } from "./cycle";
import type { createClient } from "@/lib/supabase";
import {
  NAUSEA_QUERY_MAX_ROWS,
  NAUSEA_SUMMARY_LIMIT,
  NAUSEA_WINDOW_DAYS,
  NauseaToggleSchema,
  isNauseaToday,
  loadNauseaCounts,
  nauseaDaysAfterDose,
  nauseaDaysView,
} from "./nausea";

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

describe("nauseaDaysView", () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ day_date: `2026-01-${String(i + 1).padStart(2, "0")}` }));

  it("is empty and not truncated for null or no rows", () => {
    expect(nauseaDaysView(null)).toEqual({ days: [], truncated: false });
    expect(nauseaDaysView([])).toEqual({ days: [], truncated: false });
  });

  it("is not truncated exactly at the cap", () => {
    const view = nauseaDaysView(rows(NAUSEA_SUMMARY_LIMIT));
    expect(view.days).toHaveLength(NAUSEA_SUMMARY_LIMIT);
    expect(view.truncated).toBe(false);
  });

  it("drops the extra row and flags truncation over the cap", () => {
    const view = nauseaDaysView(rows(NAUSEA_SUMMARY_LIMIT + 1));
    expect(view.days).toHaveLength(NAUSEA_SUMMARY_LIMIT);
    expect(view.truncated).toBe(true);
  });
});

describe("loadNauseaCounts", () => {
  type Client = NonNullable<ReturnType<typeof createClient>>;
  const doses = [
    { id: "new", dose_date: "2026-10-12" },
    { id: "old", dose_date: "2026-10-08" },
  ];
  const today = "2026-10-20";

  // Stub of from().select().gte().order() resolving to the given result; records the lower bound.
  function stub(result: { data: { day_date: string }[] | null; error: { code: string; message: string } | null }) {
    const gte = vi.fn(() => ({ order: () => Promise.resolve(result) }));
    const from = vi.fn(() => ({ select: () => ({ gte }) }));
    return { client: { from } as unknown as Client, from, gte };
  }

  afterEach(() => vi.restoreAllMocks());

  it("returns null without querying when there are no doses", async () => {
    const { client, from } = stub({ data: [], error: null });
    expect(await loadNauseaCounts(client, [], today)).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("counts from the oldest dose date", async () => {
    const { client, gte } = stub({
      data: [{ day_date: "2026-10-08" }, { day_date: "2026-10-11" }, { day_date: "2026-10-12" }],
      error: null,
    });
    const counts = await loadNauseaCounts(client, doses, today);
    expect(gte).toHaveBeenCalledWith("day_date", "2026-10-08");
    expect(counts?.get("old")).toBe(2);
    expect(counts?.get("new")).toBe(1);
  });

  it("returns null and logs code and message on a lookup error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { client } = stub({ data: null, error: { code: "42P01", message: "relation missing" } });
    expect(await loadNauseaCounts(client, doses, today)).toBeNull();
    expect(log).toHaveBeenCalledWith("nausea history lookup failed", { code: "42P01", message: "relation missing" });
  });

  it("returns null when the result may have been cut off", async () => {
    const data = Array.from({ length: NAUSEA_QUERY_MAX_ROWS }, () => ({ day_date: "2026-10-09" }));
    const { client } = stub({ data, error: null });
    expect(await loadNauseaCounts(client, doses, today)).toBeNull();
  });
});
