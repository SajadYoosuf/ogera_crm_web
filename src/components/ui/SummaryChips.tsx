"use client";

/**
 * Summary chips: the phone version of the page summary tiles. Four full tiles would fill half a phone screen
 * before the first row of the list, so on a phone they are one row of equal small chips you can swipe.
 * From the md breakpoint up the pages show their full tiles instead (the row is `md:hidden`).
 * Every chip is the same size, so a long label ("Converted this month") wraps instead of stretching its chip.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import { Skeleton } from "./states";
import { cn } from "./cn";

const CHIP = "flex h-16 w-[108px] shrink-0 snap-start flex-col justify-center gap-0.5 rounded-xl border px-3 text-left leading-tight transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35";

export function SummaryChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="-mx-4 flex snap-x scroll-pl-4 gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      {children}
    </section>
  );
}

export function SummaryChip({ label, value, active, tone = "default", ariaLabel, onClick, href }: {
  label: string;
  value: string;
  active?: boolean;
  tone?: "default" | "dark" | "warning";
  /** Spoken name for a chip that does something (filters the list, opens a page). */
  ariaLabel?: string;
  onClick?: () => void;
  href?: string;
}) {
  const body = (
    <>
      <span className={cn("text-[17px] font-semibold tabular-nums", tone === "warning" ? "text-warning-600" : tone === "dark" && !active ? "text-white" : "text-navy-900")}>{value}</span>
      <span className={cn("line-clamp-2 text-xs", tone === "dark" && !active ? "text-white/80" : "text-navy-600")}>{label}</span>
    </>
  );
  const style = cn(
    CHIP,
    active ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600/30"
      : tone === "dark" ? "border-transparent bg-navy-800"
      : tone === "warning" ? "border-warning-200/80 bg-warning-50/70"
      : "border-navy-200 bg-white",
  );
  if (href) return <Link href={href} aria-label={ariaLabel} className={style}>{body}</Link>;
  if (onClick) return <button type="button" aria-pressed={!!active} aria-label={ariaLabel} onClick={onClick} className={style}>{body}</button>;
  return <div className={style}>{body}</div>;
}

export function SummaryChipsSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden md:hidden" role="status" aria-label="Loading summary">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-[108px] shrink-0 rounded-xl" />)}
    </div>
  );
}
