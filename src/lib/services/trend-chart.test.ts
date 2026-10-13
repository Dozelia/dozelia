import { describe, expect, it } from "vitest";
import { trendChart } from "./trend-chart";

const BOX = { width: 320, height: 120, pad: 8 };

describe("trendChart", () => {
  it("returns null for fewer than two points", () => {
    expect(trendChart([], BOX)).toBeNull();
    expect(trendChart([{ date: "2026-10-01", value: 80 }], BOX)).toBeNull();
  });

  it("puts the first point at the left pad and the last at the right pad", () => {
    const chart = trendChart(
      [
        { date: "2026-10-01", value: 80 },
        { date: "2026-10-11", value: 78 },
      ],
      BOX,
    );
    expect(chart?.first).toMatchObject({ x: 8, date: "2026-10-01", value: 80 });
    expect(chart?.last).toMatchObject({ x: 312, date: "2026-10-11", value: 78 });
    expect(chart?.count).toBe(2);
    expect(chart?.points).toBe("8,8 312,112");
  });

  it("gives the same result for newest-first and oldest-first input", () => {
    const oldestFirst = [
      { date: "2026-10-01", value: 80 },
      { date: "2026-10-05", value: 79 },
      { date: "2026-10-11", value: 78 },
    ];
    expect(trendChart([...oldestFirst].reverse(), BOX)).toEqual(trendChart(oldestFirst, BOX));
  });

  it("spaces a middle point proportionally to its date", () => {
    const chart = trendChart(
      [
        { date: "2026-10-01", value: 80 },
        { date: "2026-10-03", value: 79 },
        { date: "2026-10-11", value: 78 },
      ],
      BOX,
    );
    // 2 of 10 days -> 8 + 0.2 * 304 = 68.8
    expect(chart?.points.split(" ")[1].split(",")[0]).toBe("68.8");
  });

  it("draws equal values as a flat line at mid-height", () => {
    const chart = trendChart(
      [
        { date: "2026-10-01", value: 80 },
        { date: "2026-10-02", value: 80 },
      ],
      BOX,
    );
    expect(chart?.first.y).toBe(60);
    expect(chart?.last.y).toBe(60);
  });

  it("draws a heavier value higher (smaller y)", () => {
    const chart = trendChart(
      [
        { date: "2026-10-01", value: 82 },
        { date: "2026-10-02", value: 80 },
      ],
      BOX,
    );
    expect(chart?.first.y).toBeLessThan(chart?.last.y ?? 0);
  });
});
