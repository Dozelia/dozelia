import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WeightEntry } from "@/types";
import { proteinTargetForProfile } from "./protein";
import {
  WEIGHT_HISTORY_LIMIT,
  WeightFieldsSchema,
  WeightKgSchema,
  effectiveWeight,
  formatWeightChange,
  formatWeightKg,
  weightHistoryView,
} from "./weights";

function row(i: number, weight_kg: number): WeightEntry {
  return {
    id: `id-${i}`,
    entry_date: new Date(Date.UTC(2026, 5, 30) - i * 86_400_000).toISOString().slice(0, 10),
    weight_kg,
  };
}

function firstCode(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe("WeightKgSchema", () => {
  it.each([
    ["30", 30],
    ["300", 300],
    ["82.5", 82.5],
  ])("accepts %s", (input, expected) => {
    expect(WeightKgSchema.parse(input)).toBe(expected);
  });

  it("rejects values outside 30-300 with weight_range", () => {
    expect(firstCode(WeightKgSchema.safeParse("29.9"))).toBe("weight_range");
    expect(firstCode(WeightKgSchema.safeParse("300.1"))).toBe("weight_range");
  });

  it("rejects a comma and non-numbers with weight_format", () => {
    expect(firstCode(WeightKgSchema.safeParse("82,5"))).toBe("weight_format");
    expect(firstCode(WeightKgSchema.safeParse("abc"))).toBe("weight_format");
  });
});

describe("WeightFieldsSchema", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-30T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("accepts today and a past date", () => {
    expect(WeightFieldsSchema.safeParse({ entry_date: "2026-06-30", weight: "82.5" }).success).toBe(true);
    expect(WeightFieldsSchema.safeParse({ entry_date: "2026-01-01", weight: "82.5" }).success).toBe(true);
  });

  it("rejects a future date with weight_date_in_future", () => {
    expect(firstCode(WeightFieldsSchema.safeParse({ entry_date: "2026-07-01", weight: "82.5" }))).toBe(
      "weight_date_in_future",
    );
  });

  it("rejects an impossible calendar date and a bad format with date_invalid", () => {
    expect(firstCode(WeightFieldsSchema.safeParse({ entry_date: "2026-02-30", weight: "82.5" }))).toBe("date_invalid");
    expect(firstCode(WeightFieldsSchema.safeParse({ entry_date: "30.06.2026", weight: "82.5" }))).toBe("date_invalid");
  });

  it("rejects a bad weight", () => {
    expect(firstCode(WeightFieldsSchema.safeParse({ entry_date: "2026-06-30", weight: "29.9" }))).toBe("weight_range");
  });
});

describe("weightHistoryView", () => {
  it("treats null and empty as an empty, untruncated history", () => {
    expect(weightHistoryView(null)).toEqual({ entries: [], truncated: false });
    expect(weightHistoryView([])).toEqual({ entries: [], truncated: false });
  });

  it("gives a single row a null change", () => {
    expect(weightHistoryView([row(0, 80)]).entries[0].change).toBeNull();
  });

  it("computes the change to the next-older row, null for the oldest", () => {
    const { entries } = weightHistoryView([row(0, 82.5), row(1, 83), row(2, 80)]);
    expect(entries.map((e) => e.change)).toEqual([-0.5, 3, null]);
  });

  it("has no float noise for 0.1 steps", () => {
    const { entries } = weightHistoryView([row(0, 82.5), row(1, 82.4), row(2, 82.3), row(3, 82.4)]);
    expect(entries.map((e) => e.change)).toEqual([0.1, 0.1, -0.1, null]);
    expect(weightHistoryView([row(0, 0.3 + 80), row(1, 80)]).entries[0].change).toBe(0.3);
  });

  it("uses the next-older row even across a date gap", () => {
    const rows: WeightEntry[] = [
      { id: "a", entry_date: "2026-06-30", weight_kg: 81 },
      { id: "b", entry_date: "2026-01-01", weight_kg: 85 },
    ];
    expect(weightHistoryView(rows).entries[0].change).toBe(-4);
  });

  it("shows 90 rows untruncated, with the oldest as the first entry", () => {
    const rows = Array.from({ length: WEIGHT_HISTORY_LIMIT }, (_, i) => row(i, 80));
    const view = weightHistoryView(rows);
    expect(view.entries).toHaveLength(WEIGHT_HISTORY_LIMIT);
    expect(view.truncated).toBe(false);
    expect(view.entries.at(-1)?.change).toBeNull();
  });

  it("with 91 rows shows 90, truncates, and uses the 91st only for the 90th's change", () => {
    const rows = Array.from({ length: WEIGHT_HISTORY_LIMIT + 1 }, (_, i) => row(i, 80));
    rows[WEIGHT_HISTORY_LIMIT] = row(WEIGHT_HISTORY_LIMIT, 78.5);
    const view = weightHistoryView(rows);
    expect(view.entries).toHaveLength(WEIGHT_HISTORY_LIMIT);
    expect(view.truncated).toBe(true);
    expect(view.entries.at(-1)?.change).toBe(1.5);
    expect(view.entries.some((e) => e.id === `id-${WEIGHT_HISTORY_LIMIT}`)).toBe(false);
  });
});

describe("formatting", () => {
  it("formats a change with sign, pl-PL comma and a true minus", () => {
    expect(formatWeightChange(0.5)).toBe("+0,5 kg");
    expect(formatWeightChange(-1.2)).toBe("−1,2 kg");
    expect(formatWeightChange(0)).toBe("bez zmian");
    expect(formatWeightChange(-0)).toBe("bez zmian");
  });

  it("formats a weight with the decimal comma", () => {
    expect(formatWeightKg(82.5)).toBe("82,5 kg");
    expect(formatWeightKg(80)).toBe("80 kg");
  });
});

describe("effectiveWeight", () => {
  const latest = { entry_date: "2026-10-12", weight_kg: 70 };

  it("prefers the latest log entry over a different profile weight", () => {
    expect(effectiveWeight(80, latest)).toEqual({ weightKg: 70, source: "log", entryDate: "2026-10-12" });
  });

  it("falls back to the profile weight without entries", () => {
    expect(effectiveWeight(80, null)).toEqual({ weightKg: 80, source: "profile", entryDate: null });
  });

  it("is null with neither", () => {
    expect(effectiveWeight(null, null)).toBeNull();
  });

  it("uses the log entry when the profile weight is null", () => {
    expect(effectiveWeight(null, latest)?.weightKg).toBe(70);
  });
});

describe("protein target from the effective weight", () => {
  const target = (profile: number | null, latest: { entry_date: string; weight_kg: number } | null, optOut = false) => {
    const eff = effectiveWeight(profile, latest);
    if (!eff) throw new Error("no weight");
    return proteinTargetForProfile({ weightKg: eff.weightKg, doctorAdvisedDifferentProtein: optOut });
  };

  it("withholds at 49.9 kg from the log even when the profile says 80", () => {
    expect(target(80, { entry_date: "2026-10-12", weight_kg: 49.9 })).toMatchObject({
      kind: "withheld",
      reason: "low_weight",
    });
  });

  it("gives 60 g at 50 kg from the log", () => {
    expect(target(80, { entry_date: "2026-10-12", weight_kg: 50 })).toEqual({ kind: "goal", grams: 60, capped: false });
  });

  it("gives 144 g at 120 kg from the log, not capped", () => {
    expect(target(70, { entry_date: "2026-10-12", weight_kg: 120 })).toEqual({
      kind: "goal",
      grams: 144,
      capped: false,
    });
  });

  it("withholds for the opt-out regardless of source", () => {
    expect(target(80, { entry_date: "2026-10-12", weight_kg: 70 }, true)).toMatchObject({ reason: "doctor_advised" });
    expect(target(80, null, true)).toMatchObject({ reason: "doctor_advised" });
  });
});
