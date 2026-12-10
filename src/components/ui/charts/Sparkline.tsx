"use client";

import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { CHART } from "./palette";

/** A tiny trend line with no axes, for KPI tiles. Decorative: the tile's number and change carry the meaning. */
export function Sparkline({ values, color = CHART.green, height = 36 }: { values: number[]; color?: string; height?: number }) {
  if (values.length < 2) return null;
  const id = `spark-${color.replace(/\W/g, "")}`;
  return (
    <div aria-hidden="true" style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={values.map((value, index) => ({ index, value }))} margin={{ top: 2, right: 0, bottom: 2, left: 0 }} accessibilityLayer={false}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.2} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={1.75} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
