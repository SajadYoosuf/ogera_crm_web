"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState } from "../states";
import { ChartTooltip } from "./ChartTooltip";
import { ChartLegend, ChartTable } from "./Legend";
import { CHART, formatCompact, niceMax, seriesColor, type ChartPoint, type ChartSeries } from "./palette";

export type TimeChartProps = {
  /** Names the chart for screen readers, which also get a table of the numbers. */
  title: string;
  series: ChartSeries[];
  points: ChartPoint[];
  empty?: string;
  height?: number;
  /** Format for the tooltip and axis. Use for currency, e.g. (v) => `₹${formatNumber(v)}`. */
  format?: (value: number) => string;
};

const TICK = { fill: CHART.axis, fontSize: 12 };

function prepare(points: ChartPoint[], series: ChartSeries[]) {
  const data = points.map((point) => ({ label: point.label, ...point.values }));
  const largest = Math.max(0, ...points.flatMap((p) => series.map((s) => p.values[s.key] ?? 0)));
  return { data, largest };
}

/** Columns over time. Best for counts per day or week, one or two series. Same props as the old dashboard ColumnChart. */
export function ColumnChart({ title, series, points, empty = "Nothing to show for these dates.", height = 220, format }: TimeChartProps) {
  const { data, largest } = prepare(points, series);
  if (largest === 0) return <EmptyState className="py-10" title={empty} />;
  return (
    <figure className="m-0" aria-label={title}>
      <div className="mb-3"><ChartLegend series={series} /></div>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%" accessibilityLayer={false}>
            <defs>
              {series.map((s, index) => (
                <linearGradient key={s.key} id={`bar-${title.replace(/\W/g, "")}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={seriesColor(s, index)} stopOpacity={1} />
                  <stop offset="100%" stopColor={seriesColor(s, index)} stopOpacity={0.72} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: CHART.grid }} interval="preserveStartEnd" minTickGap={20} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} width={36} allowDecimals={false} domain={[0, niceMax(largest)]} tickFormatter={formatCompact} />
            <Tooltip cursor={{ fill: CHART.cursor }} content={<ChartTooltip format={format} />} />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={`url(#bar-${title.replace(/\W/g, "")}-${s.key})`} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable title={title} series={series} points={points} />
    </figure>
  );
}

/** A smooth area over time. Best for a value that moves continuously: revenue, pipeline value, response time. */
export function TrendChart({ title, series, points, empty = "Nothing to show for these dates.", height = 220, format }: TimeChartProps) {
  const { data, largest } = prepare(points, series);
  if (largest === 0) return <EmptyState className="py-10" title={empty} />;
  return (
    <figure className="m-0" aria-label={title}>
      <div className="mb-3"><ChartLegend series={series} /></div>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <defs>
              {series.map((s, index) => (
                <linearGradient key={s.key} id={`fill-${title.replace(/\W/g, "")}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={seriesColor(s, index)} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={seriesColor(s, index)} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: CHART.grid }} interval="preserveStartEnd" minTickGap={28} />
            <YAxis tick={TICK} tickLine={false} axisLine={false} width={44} domain={[0, niceMax(largest)]} tickFormatter={formatCompact} />
            <Tooltip cursor={{ stroke: CHART.other, strokeDasharray: "3 3" }} content={<ChartTooltip format={format} />} />
            {series.map((s, index) => (
              <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={seriesColor(s, index)} strokeWidth={2} fill={`url(#fill-${title.replace(/\W/g, "")}-${s.key})`} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} isAnimationActive={false} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable title={title} series={series} points={points} />
    </figure>
  );
}
