"use client";

/**
 * A compact figure for the summary strip at the top of a list page (Sales, Quotations, Expenses).
 * One row of these keeps a page's headline numbers in about 100px, so the list stays in view.
 *
 *   <div className={SUMMARY_GRID}>
 *     <SummaryTile label="Revenue" value="₹2,37,000" tone="dark" aside={<SummaryChange current={a} previous={b} onDark />} />
 *     <SummaryTile label="Collected" value="₹1,69,000" hint="71% of revenue"><SummaryBar percent={71} /></SummaryTile>
 *   </div>
 *
 * Tones: "dark" is the page's one emphasised figure (use it once per strip); "warning" marks money
 * or work that needs attention; everything else stays white.
 *
 * Every tile carries an icon chip top-right, the same chip as the main Dashboard tiles, so a figure is
 * recognised by shape before it is read. Pick an icon that names the thing counted (Wallet for money in,
 * Hourglass for money owed, FileText for drafts).
 */

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";
import { Skeleton } from "./states";

export type SummaryTone = "default" | "dark" | "warning";

/** The icon chip, matching the main Dashboard's tiles. */
const CHIP: Record<SummaryTone, string> = {
  default: "bg-brand-gradient text-white shadow-[inset_0_1px_0_rgb(255_255_255/30%),0_6px_12px_-4px_rgb(14_122_79/55%)]",
  warning: "bg-linear-to-br from-[#f2b24d] to-[#c98013] text-white shadow-[inset_0_1px_0_rgb(255_255_255/40%),0_6px_12px_-4px_rgb(201_128_19/55%)]",
  dark: "bg-white/10 text-brand-300 ring-1 ring-white/15",
};

/** Two tiles a row on phones, four from lg up. */
export const SUMMARY_GRID = "grid grid-cols-2 gap-3 lg:grid-cols-4";

const SURFACE: Record<SummaryTone, string> = {
  default: "border-white/80 bg-glass text-navy-900 shadow-glass ring-1 ring-navy-900/5",
  warning: "border-warning-200/80 bg-warning-50/70 text-navy-900 shadow-glass ring-1 ring-warning-600/10",
  dark: "relative isolate overflow-hidden border-transparent bg-[linear-gradient(140deg,#0a1b2e_0%,#112a46_60%,#0b4a37_140%)] text-white shadow-lg",
};

export function SummaryTile({
  label,
  value,
  hint,
  icon: Icon,
  aside,
  tone = "default",
  valueClassName,
  className,
  children,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Icon chip in the top-right corner (a lucide-react icon). */
  icon?: LucideIcon;
  /** Next to the label: a change pill or a tiny chart. */
  aside?: ReactNode;
  tone?: SummaryTone;
  valueClassName?: string;
  className?: string;
  /** Extra content under the hint, e.g. a SummaryBar or a row of filter chips. */
  children?: ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <div className={cn("flex min-w-0 flex-col rounded-card border px-3.5 py-3 sm:px-4 sm:py-3.5", SURFACE[tone], className)}>
      {dark && <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 -z-10 size-36 rounded-full bg-brand-600/30 blur-2xl" />}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-x-2 gap-y-1 sm:flex-wrap">
          <p className={cn("truncate text-xs font-medium leading-5 sm:text-[13px]", dark ? "text-white/75" : "text-navy-500")}>{label}</p>
          {aside}
        </div>
        {Icon && (
          <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-[10px] sm:size-9", CHIP[tone])}>
            <Icon className="size-4" strokeWidth={1.9} />
          </span>
        )}
      </div>
      {/* A div, not a p: some values hold a chart or bar, which render divs and are invalid inside a paragraph. */}
      <div className={cn("-mt-1 truncate text-xl font-semibold leading-8 tabular-nums tracking-[-0.025em] sm:text-2xl", Icon && "pr-1", valueClassName)}>{value}</div>
      {hint && <p className={cn("truncate text-xs leading-5 max-sm:hidden", dark ? "text-white/65" : "text-navy-500")}>{hint}</p>}
      {children}
    </div>
  );
}

/** Up or down against an earlier figure, as a small pill. Shows nothing when there is no earlier figure. */
export function SummaryChange({ current, previous, onDark = false, upIsGood = true }: { current: number; previous: number; onDark?: boolean; upIsGood?: boolean }) {
  if (previous <= 0) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  const up = change > 0;
  const flat = change === 0;
  const good = flat ? null : up === upIsGood;
  const tone = good === null
    ? onDark ? "bg-white/10 text-white/80" : "bg-navy-50 text-navy-600"
    : good
      ? onDark ? "bg-brand-300/15 text-brand-300" : "bg-success-50 text-success-600"
      : onDark ? "bg-white/10 text-[#ffb4ab]" : "bg-danger-50 text-danger-600";
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-px text-[11px] font-semibold tabular-nums", tone)}>
      {!flat && (
        <svg viewBox="0 0 12 12" className={cn("size-2.5", !up && "rotate-180")} aria-hidden="true"><path d="M6 2.5 10 8H2z" fill="currentColor" /></svg>
      )}
      <span className="sr-only">{flat ? "No change" : up ? "Up" : "Down"} on the period before:</span>
      {Math.abs(change)}%
    </span>
  );
}

/** A thin bar for a share, e.g. money collected out of money billed. */
export function SummaryBar({ percent, label, tone = "brand" }: { percent: number; label: string; tone?: "brand" | "warning" }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-navy-100" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full", tone === "brand" ? "bg-brand-gradient" : "bg-warning-600")} style={{ width: `${value}%` }} />
    </div>
  );
}

/** Placeholder strip while the figures load. */
export function SummarySkeleton({ count = 4, darkFirst = true }: { count?: number; darkFirst?: boolean }) {
  return (
    <div className={SUMMARY_GRID} role="status" aria-label="Loading summary">
      {Array.from({ length: count }).map((_, index) => {
        const dark = darkFirst && index === 0;
        return (
          <div key={index} className={cn("rounded-card border px-4 py-3 shadow-card", dark ? "border-transparent bg-navy-900/90" : "border-navy-200/80 bg-white")}>
            <Skeleton className={cn("h-3 w-20", dark && "bg-white/15")} />
            <Skeleton className={cn("mt-2 h-6 w-28", dark && "bg-white/15")} />
            <Skeleton className={cn("mt-2 h-3 w-24", dark && "bg-white/10")} />
          </div>
        );
      })}
    </div>
  );
}
