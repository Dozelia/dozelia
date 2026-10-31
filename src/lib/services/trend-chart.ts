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

/** Axis ticks (low, middle, high) around the values: 0.5 kg margin, span at least 2 and even, integer middle. */
export function chartTicks(values: number[]): [number, number, number] {
  const low = Math.floor(Math.min(...values) - 0.5);
  let high = Math.ceil(Math.max(...values) + 0.5);
  if (high - low < 2) high = low + 2;
  if ((high - low) % 2 !== 0) high += 1;
  return [low, (low + high) / 2, high];
}

/**
 * Line geometry for dated values: x by day, y by value (higher value drawn higher). Null below two points.
 * `range` places y against fixed axis ticks instead of the data min/max.
 */
export function trendChart(
  points: TrendInput[],
  box: ChartBox,
  range?: { min: number; max: number },
): { points: string; first: ChartPoint; last: ChartPoint; count: number; all: ChartPoint[] } | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const t0 = Date.parse(sorted[0].date);
  const span = (Date.parse(sorted[sorted.length - 1].date) - t0) / DAY_MS;
  const values = sorted.map((p) => p.value);
  const min = range?.min ?? Math.min(...values);
  const max = range?.max ?? Math.max(...values);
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
    all: laid,
  };
}
