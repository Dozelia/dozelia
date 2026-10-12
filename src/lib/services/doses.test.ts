import { describe, expect, it } from "vitest";
import type { Dose } from "@/types";
import { DOSE_HISTORY_LIMIT, doseHistoryView, doseRowLabel, formatDoseDate } from "./doses";

function makeDoses(count: number): Dose[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${i}`,
    drug: "ozempic" as const,
    dose_date: new Date(Date.UTC(2026, 0, 1) - i * 86_400_000).toISOString().slice(0, 10),
  }));
}

describe("doseHistoryView", () => {
  it("treats null as an empty, untruncated history", () => {
    expect(doseHistoryView(null)).toEqual({ doses: [], truncated: false });
  });

  it.each([0, 1, DOSE_HISTORY_LIMIT])("keeps all %i rows without truncating", (count) => {
    const input = makeDoses(count);
    expect(doseHistoryView(input)).toEqual({ doses: input, truncated: false });
  });

  it("keeps the first 52 rows in order and flags truncation at 53", () => {
    const input = makeDoses(DOSE_HISTORY_LIMIT + 1);
    const view = doseHistoryView(input);
    expect(view.doses).toEqual(input.slice(0, DOSE_HISTORY_LIMIT));
    expect(view.truncated).toBe(true);
  });
});

describe("formatDoseDate", () => {
  it("formats a date in Polish with the genitive month and year", () => {
    expect(formatDoseDate("2026-10-05")).toBe("5 października 2026");
  });

  it("does not shift the first of a month", () => {
    expect(formatDoseDate("2026-01-01")).toBe("1 stycznia 2026");
  });
});

describe("doseRowLabel", () => {
  it("joins the drug label and the Polish date", () => {
    expect(doseRowLabel({ drug: "ozempic", dose_date: "2026-10-05" })).toBe("Ozempic, 5 października 2026");
  });

  it("does not shift the first of a month", () => {
    expect(doseRowLabel({ drug: "wegovy", dose_date: "2026-01-01" })).toBe("Wegovy, 1 stycznia 2026");
  });
});
