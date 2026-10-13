import { describe, expect, it } from "vitest";
import { buildTimeline } from "./timeline";
import type { WeightHistoryRow } from "./weights";

const w = (entry_date: string, weight_kg: number): WeightHistoryRow => ({
  id: `w-${entry_date}`,
  entry_date,
  weight_kg,
  change: null,
});
const d = (id: string, dose_date: string, drug: "ozempic" | "mounjaro" | "wegovy" = "ozempic") => ({
  id,
  drug,
  dose_date,
});
const base = {
  doses: [],
  dosesTruncated: false,
  weights: [],
  weightsTruncated: false,
  nauseaDays: [],
  nauseaTruncated: false,
};

describe("buildTimeline", () => {
  it("returns nothing for empty input", () => {
    expect(buildTimeline(base)).toEqual({ days: [], since: null });
  });

  it("puts every kind of one date into one day", () => {
    const { days } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-23")],
      weights: [w("2026-09-23", 82.5)],
      nauseaDays: ["2026-09-23"],
    });
    expect(days).toEqual([{ date: "2026-09-23", doses: [{ id: "a", drug: "ozempic" }], weightKg: 82.5, nausea: true }]);
  });

  it("keeps two doses of one date in input order", () => {
    const { days } = buildTimeline({
      ...base,
      doses: [d("b", "2026-09-23", "mounjaro"), d("a", "2026-09-23", "ozempic")],
    });
    expect(days).toHaveLength(1);
    expect(days[0]?.doses.map((x) => x.id)).toEqual(["b", "a"]);
  });

  it("orders days newest first across kinds", () => {
    const { days } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-10")],
      weights: [w("2026-09-20", 80)],
      nauseaDays: ["2026-09-15"],
    });
    expect(days.map((x) => x.date)).toEqual(["2026-09-20", "2026-09-15", "2026-09-10"]);
  });

  it("drops nothing without truncation", () => {
    const { days, since } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-10")],
      weights: [w("2026-09-01", 80)],
    });
    expect(since).toBeNull();
    expect(days).toHaveLength(2);
  });

  it("drops the oldest date and older days of every kind when one list is truncated", () => {
    const { days, since } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-20"), d("b", "2026-09-10")],
      dosesTruncated: true,
      weights: [w("2026-09-15", 80), w("2026-09-05", 81)],
      nauseaDays: ["2026-09-08"],
    });
    expect(since).toBe("2026-09-10");
    expect(days.map((x) => x.date)).toEqual(["2026-09-20", "2026-09-15"]);
  });

  it("uses the later cut when two lists are truncated", () => {
    const { days, since } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-20"), d("b", "2026-09-05")],
      dosesTruncated: true,
      weights: [w("2026-09-25", 80), w("2026-09-12", 81)],
      weightsTruncated: true,
    });
    expect(since).toBe("2026-09-12");
    expect(days.map((x) => x.date)).toEqual(["2026-09-25", "2026-09-20"]);
  });

  it("drops a date split by the dose cap", () => {
    const { days } = buildTimeline({
      ...base,
      doses: [d("a", "2026-09-20"), d("b", "2026-09-10", "wegovy")],
      dosesTruncated: true,
    });
    expect(days.map((x) => x.date)).toEqual(["2026-09-20"]);
  });

  it("ignores a truncated empty list", () => {
    const { days, since } = buildTimeline({ ...base, nauseaTruncated: true, weights: [w("2026-09-01", 80)] });
    expect(since).toBeNull();
    expect(days).toHaveLength(1);
  });
});
