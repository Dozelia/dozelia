import { describe, expect, it } from "vitest";
import { chartTicks, trendChart } from "./trend-chart";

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

describe("chartTicks", () => {
  it("widens flat values to a span of 2", () => {
    expect(chartTicks([80, 80])).toEqual([79, 80, 81]);
  });

  it("uses a span of 2 for a 0.4 kg spread", () => {
    expect(chartTicks([80, 80.4])).toEqual([79, 80, 81]);
  });

  it("raises an odd span to an even one so the middle is an integer", () => {
    const [low, mid, high] = chartTicks([78, 81]);
    expect([low, mid, high]).toEqual([77, 80, 83]);
    expect(Number.isInteger(mid)).toBe(true);
    expect((high - low) % 2).toBe(0);
  });
});

describe("trendChart with a y range and all points", () => {
  const input = [
    { date: "2026-10-11", value: 78 },
    { date: "2026-10-01", value: 80 },
    { date: "2026-10-06", value: 79 },
  ];
  const [low, , high] = chartTicks([78, 80]);
  const chart = trendChart(input, { width: 100, height: 100, pad: 0 }, { min: low, max: high });

  it("places the low tick at y 100 and the high tick at y 0", () => {
    const edge = trendChart(
      [
        { date: "2026-10-01", value: 77 },
        { date: "2026-10-02", value: 81 },
      ],
      { width: 100, height: 100, pad: 0 },
      { min: 77, max: 81 },
    );
    expect(edge?.first.y).toBe(100);
    expect(edge?.last.y).toBe(0);
  });

  it("lists every point in date order, first and last matching", () => {
    expect(chart?.all.map((p) => p.date)).toEqual(["2026-10-01", "2026-10-06", "2026-10-11"]);
    expect(chart?.first).toEqual(chart?.all[0]);
    expect(chart?.last).toEqual(chart?.all.at(-1));
  });
});
