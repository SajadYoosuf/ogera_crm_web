/**
 * Chart colours. SVG attributes cannot always resolve CSS variables, so these mirror the tokens in globals.css.
 * Rules: green leads (first series), navy second; only add a third series when it is labelled directly.
 * Never rely on colour alone: every chart also names its series in a legend and in the tooltip.
 */
export const CHART = {
  series: ["#0E7A4F", "#1B3B5A", "#C27A0E", "#3B82C4", "#7A8CA6"],
  green: "#0E7A4F",
  navy: "#1B3B5A",
  other: "#A1B2C4",
  grid: "#E1E8F0",
  axis: "#557392",
  cursor: "rgb(14 122 79 / 8%)",
} as const;

export type ChartSeries = { key: string; label: string; color?: string };
export type ChartPoint = { label: string; values: Record<string, number> };

export function seriesColor(series: ChartSeries, index: number): string {
  return series.color ?? CHART.series[index % CHART.series.length];
}

/** A clean top for an axis so the ticks land on whole numbers. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 6, 8, 10].map((step) => step * power).find((top) => top >= value) ?? 10 * power;
}

/** Indian digit grouping: 1,11,111. Short form for axes: 12.5K, 3.2L, 1.4Cr. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (abs >= 1e7) return `${trim(value / 1e7)}Cr`;
  if (abs >= 1e5) return `${trim(value / 1e5)}L`;
  if (abs >= 1e3) return `${trim(value / 1e3)}K`;
  return String(value);
}
