export interface TrendInput {
  date: string;
  value: number;
}

export interface ChartPoint {
  x: number;
  y: number;
  date: string;
  value: number;
}

export interface ChartBox {
  width: number;
  height: number;
  pad: number;
}

const DAY_MS = 86_400_000;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Line geometry for dated values: x by day, y by value (higher value drawn higher). Null below two points. */
export function trendChart(
  points: TrendInput[],
  box: ChartBox,
): { points: string; first: ChartPoint; last: ChartPoint; count: number } | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const t0 = Date.parse(sorted[0].date);
  const span = (Date.parse(sorted[sorted.length - 1].date) - t0) / DAY_MS;
  const values = sorted.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const innerW = box.width - 2 * box.pad;
  const innerH = box.height - 2 * box.pad;
  const laid: ChartPoint[] = sorted.map((p) => {
    const days = (Date.parse(p.date) - t0) / DAY_MS;
    const x = span === 0 ? box.pad : box.pad + (days / span) * innerW;
    const y = max === min ? box.height / 2 : box.height - box.pad - ((p.value - min) / (max - min)) * innerH;
    return { x: round2(x), y: round2(y), date: p.date, value: p.value };
  });
  return {
    points: laid.map((p) => `${p.x},${p.y}`).join(" "),
    first: laid[0],
    last: laid[laid.length - 1],
    count: laid.length,
  };
}
