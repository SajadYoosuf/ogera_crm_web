"use client";

/** Four headline numbers: a label with a small icon, the figure, and one line saying what it counts. */

import type { ReactNode } from "react";

export type Kpi = { label: string; value: string; sub: string; icon: ReactNode; tint: string; tone: string; pill?: { text: string; bg: string; fg: string } };

export default function KpiCards({ items, loading }: { items: Kpi[]; loading: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((k) => (
        <li key={k.label} className="min-w-0 rounded-[20px] border border-[#E6EBE8] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[13px] font-medium text-[#5F6672]">{k.label}</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ background: k.tint, color: k.tone }} aria-hidden="true">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{k.icon}</svg>
            </span>
          </div>
          {loading ? (
            <div className="mt-3 h-8 w-20 animate-pulse rounded-lg bg-[#F0F3F1]" />
          ) : (
            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-['Sora',system-ui,sans-serif] text-[26px] font-bold leading-none tracking-[-0.02em] tabular-nums text-[#1A1C21] sm:text-[30px]">{k.value}</p>
              {k.pill ? <span className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={{ background: k.pill.bg, color: k.pill.fg }}>{k.pill.text}</span> : null}
            </div>
          )}
          <p className="mt-2 truncate text-xs text-[#8A8F9C]">{loading ? "" : k.sub}</p>
        </li>
      ))}
    </ul>
  );
}
