"use client";

/** Activities and calls over the period: two lines in a plain SVG that scales to any width. */

import { formatDate } from "@/lib/shared/format";
import type { TrendPoint } from "../types";
import { EmptyNote } from "./ui";

const W = 600;
const H = 160;
const PAD = 8;

function path(values: number[], max: number): string {
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0;
  return values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(PAD + i * step).toFixed(1)},${(H - PAD - (v * (H - PAD * 2)) / max).toFixed(1)}`)
    .join(" ");
}

export default function TrendChart({ trend, daysPerPoint }: { trend: TrendPoint[]; daysPerPoint: number }) {
  const total = trend.reduce((a, p) => a + p.total, 0);
  if (trend.length === 0 || total === 0) return <EmptyNote>No activity logged in this period.</EmptyNote>;
  const max = Math.max(1, ...trend.map((p) => Math.max(p.total, p.calls)));
  const calls = trend.reduce((a, p) => a + p.calls, 0);
  return (
    <figure className="min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-40 w-full"
        role="img"
        aria-label={`Activity trend: ${total} activities and ${calls} calls, ${daysPerPoint > 1 ? "by week" : "by day"}`}
        preserveAspectRatio="none"
      >
        <path d={path(trend.map((p) => p.total), max)} fill="none" stroke="#0E7A4F" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <path d={path(trend.map((p) => p.calls), max)} fill="none" stroke="#1565D8" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#8A8F9C]">
        <span>{formatDate(trend[0].date)} – {formatDate(trend[trend.length - 1].date)}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-[#0E7A4F]" />Activities {total}</span>
          <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#1565D8]" />Calls {calls}</span>
        </span>
      </figcaption>
    </figure>
  );
}
