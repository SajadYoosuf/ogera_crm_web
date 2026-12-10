import type { ReactNode } from "react";
import { cn } from "../cn";
import { StatusPill } from "../StatusPill";
import { Sparkline } from "./Sparkline";

export type StatTone = "default" | "warning" | "danger" | "success";

const SURFACE: Record<StatTone, string> = {
  default: "border-navy-200/80 bg-white",
  warning: "border-warning-200 bg-warning-50/60",
  danger: "border-danger-200 bg-danger-50/60",
  success: "border-success-200 bg-success-50/60",
};

/**
 * One headline number with its label, an optional change and an optional trend line. The tone tints the tile
 * only when the number needs attention (overdue, not contacted); a normal tile stays white.
 */
export function StatTile({ label, value, hint, change, trend, tone = "default", className }: { label: string; value: ReactNode; hint?: ReactNode; change?: { text: string; direction: "up" | "down" | "flat"; good?: boolean }; trend?: number[]; tone?: StatTone; className?: string }) {
  const changeTone = change?.direction === "flat" ? "neutral" : change?.good === false ? "danger" : "success";
  return (
    <div className={cn("flex min-w-0 flex-col rounded-card border p-4 shadow-card", SURFACE[tone], className)}>
      <p className="truncate text-[13px] font-medium text-navy-500">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <p className="text-[28px] font-semibold leading-9 tabular-nums tracking-[-0.02em] text-navy-900">{value}</p>
        {change && <StatusPill tone={changeTone} dot={false} size="sm">{change.direction === "up" ? "▲ " : change.direction === "down" ? "▼ " : ""}{change.text}</StatusPill>}
      </div>
      {hint && <p className="mt-0.5 text-[13px] leading-5 text-navy-500">{hint}</p>}
      {trend && trend.length > 1 && <div className="mt-3"><Sparkline values={trend} /></div>}
    </div>
  );
}
