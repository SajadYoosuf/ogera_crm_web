"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { EmptyState } from "../states";
import { ChartTooltip } from "./ChartTooltip";
import { cn } from "../cn";
import { CHART, formatNumber } from "./palette";

export type Slice = { key: string; label: string; value: number; color?: string };

/**
 * Share of a whole, up to five slices: lead sources, ticket status. The legend lists every slice with its
 * number and percentage, so nothing depends on colour. For more than five categories use BarList.
 */
export function DonutChart({ title, slices, centerLabel, empty = "Nothing to show yet.", size = 168, className, legendClassName }: { title: string; slices: Slice[]; centerLabel?: string; empty?: string; size?: number; className?: string; legendClassName?: string }) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return <EmptyState className="py-10" title={empty} />;
  const colored = slices.map((s, index) => ({ ...s, color: s.color ?? CHART.series[index % CHART.series.length] }));
  return (
    <figure className={cn("m-0 flex flex-wrap items-center gap-x-8 gap-y-4", className)} aria-label={title}>
      <div aria-hidden="true" className="relative shrink-0" style={{ width: size, height: size }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie data={colored} dataKey="value" nameKey="label" innerRadius="68%" outerRadius="100%" paddingAngle={slices.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
              {colored.map((s) => <Cell key={s.key} fill={s.color} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums tracking-[-0.02em] text-navy-900">{formatNumber(total)}</span>
          {centerLabel && <span className="text-[13px] text-navy-500">{centerLabel}</span>}
        </div>
      </div>
      <ul className={cn("min-w-44 flex-1 space-y-2 text-sm", legendClassName)}>
        {colored.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
            <span className="truncate text-navy-600">{s.label}</span>
            <span className="ml-auto pl-3 font-medium tabular-nums text-navy-900">{formatNumber(s.value)}</span>
            <span className="w-10 text-right text-[13px] tabular-nums text-navy-500">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
