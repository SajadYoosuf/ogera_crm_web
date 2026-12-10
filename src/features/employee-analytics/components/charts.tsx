"use client";

/** Hand-drawn SVG and CSS charts. No chart library: every one scales to any width and has a text alternative. */

import { formatDate } from "@/lib/shared/format";
import { Note } from "./ui";

const GREEN = "#0E7A4F";
const RAMP = ["#EEF3F0", "#CFE5D8", "#8FC7A8", "#3E9A6F", "#0E5A3C"] as const;

function line(values: number[], w: number, h: number, pad: number): string {
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? (w - pad * 2) / (values.length - 1) : 0;
  return values.map((v, i) => `${i === 0 ? "M" : "L"}${(pad + i * step).toFixed(1)},${(h - pad - (v * (h - pad * 2)) / max).toFixed(1)}`).join(" ");
}

export function Sparkline({ values, label, width = 84, height = 26 }: { values: number[]; label: string; width?: number; height?: number }) {
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${label}: ${total} in the last ${values.length} days`} className="shrink-0">
      <path d={line(values, width, height, 2)} fill="none" stroke={total ? GREEN : "#D5DBD7"} strokeWidth={total ? 1.8 : 1.2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** One bar per day, newest on the right. Days with nothing are a thin stub, so a quiet stretch is visible, not blank. */
export function PulseRibbon({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const quiet = values.filter((v) => v === 0).length;
  return (
    <figure className="min-w-0">
      <div role="img" aria-label={`${label}: ${total} activities in ${values.length} days, ${quiet} quiet days`} className="flex h-12 items-end gap-[3px]">
        {values.map((v, i) => (
          <i key={i} title={`${values.length - 1 - i === 0 ? "Today" : `${values.length - 1 - i} days ago`}: ${v}`} className="block min-w-0 flex-1 rounded-[2px]"
            style={{ height: v ? `${Math.max(14, (v * 100) / max)}%` : "4px", background: v ? GREEN : "#DCE3DF" }} />
        ))}
      </div>
      <figcaption className="mt-1.5 flex justify-between text-[11.5px] text-[#8A8F9C]"><span>{values.length} days ago</span><span>Today</span></figcaption>
    </figure>
  );
}

/** Weekday by hour of day. Darker is busier. The one place the page uses colour for volume. */
export function Heatmap({ weekdays, grid, label }: { weekdays: string[]; grid: number[][]; label: string }) {
  const max = Math.max(0, ...grid.flat());
  if (max === 0) return <Note>No activity logged in this period.</Note>;
  const shade = (v: number) => (v === 0 ? RAMP[0] : RAMP[Math.min(4, 1 + Math.floor(((v - 1) * 4) / max))]);
  return (
    <div role="img" aria-label={label} className="min-w-0">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: "2.2rem repeat(24, minmax(0, 1fr))" }}>
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center text-[9.5px] leading-none text-[#8A8F9C]">{h % 6 === 0 ? (h === 0 ? "12a" : h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`) : ""}</span>
        ))}
        {weekdays.map((d, r) => (
          <div key={d} className="contents">
            <span className="flex items-center text-[11px] text-[#6B7080]">{d}</span>
            {grid[r].map((v, h) => (
              <i key={h} title={`${d} ${String(h).padStart(2, "0")}:00 — ${v} ${v === 1 ? "activity" : "activities"}`} className="block aspect-square min-w-0 rounded-[3px]" style={{ background: shade(v) }} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-[#8A8F9C]">
        Fewer {RAMP.map((c) => <i key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />)} More
      </div>
    </div>
  );
}

export function BarRows({ items, color = GREEN, format }: { items: { label: string; value: number; sub?: string }[]; color?: string; format?: (n: number) => string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) return <Note>Nothing to show for this period.</Note>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.label} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-[#3A3E4A]">{i.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[#1A1C21]">{format ? format(i.value) : i.value.toLocaleString("en-IN")}{i.sub ? <span className="ml-1.5 font-normal text-[#8A8F9C]">{i.sub}</span> : null}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-[#F0F3F1]"><div className="h-2 rounded-full" style={{ width: `${i.value ? Math.max(3, (i.value * 100) / max) : 0}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Progress against a target, with a tick where an even pace would be today. */
export function Meter({ percent, expected, tone }: { percent: number | null; expected: number; tone: "done" | "ahead" | "on_track" | "behind" }) {
  const fill = { done: "#0E7A4F", ahead: "#0E7A4F", on_track: "#3E9A6F", behind: "#E59A1A" }[tone];
  const shown = Math.min(100, Math.max(0, percent ?? 0));
  return (
    <div className="relative h-2.5 rounded-full bg-[#F0F3F1]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown)} aria-label={`${Math.round(percent ?? 0)} percent of target, ${Math.round(expected)} percent of the month gone`}>
      <div className="h-2.5 rounded-full" style={{ width: `${shown}%`, background: fill }} />
      {expected > 0 && expected < 100 ? <i className="absolute -top-1 h-4.5 w-0.5 bg-[#1A1C21]" style={{ left: `${expected}%`, height: 18 }} title="Where an even pace would be today" /> : null}
    </div>
  );
}

/** Columns over time (activities per day, sales per day). */
export function Columns({ points, format, label }: { points: { date: string; value: number }[]; format?: (n: number) => string; label: string }) {
  const max = Math.max(0, ...points.map((p) => p.value));
  if (points.length === 0 || max === 0) return <Note>Nothing recorded in this period.</Note>;
  return (
    <figure className="min-w-0">
      <div role="img" aria-label={label} className="flex h-36 items-end gap-[3px]">
        {points.map((p) => (
          <i key={p.date} title={`${formatDate(p.date)}: ${format ? format(p.value) : p.value}`} className="block min-w-0 flex-1 rounded-t-[3px]" style={{ height: p.value ? `${Math.max(4, (p.value * 100) / max)}%` : "2px", background: p.value ? GREEN : "#DCE3DF" }} />
        ))}
      </div>
      <figcaption className="mt-1.5 flex justify-between text-[11.5px] text-[#8A8F9C]"><span>{formatDate(points[0].date)}</span><span>{formatDate(points[points.length - 1].date)}</span></figcaption>
    </figure>
  );
}
