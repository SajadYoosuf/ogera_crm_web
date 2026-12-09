"use client";

/** Tabs on the left, period and refresh on the right. Sits on the page background, no heavy chrome. */

import type { PerformancePeriodKey } from "../api/types";

export type PerfTab = "employee" | "business";

const TABS: { key: PerfTab; label: string }[] = [
  { key: "employee", label: "Employees" },
  { key: "business", label: "Business" },
];

type Props = {
  tab: PerfTab;
  onTab: (tab: PerfTab) => void;
  periods: { key: PerformancePeriodKey; label: string }[];
  period: PerformancePeriodKey;
  onPeriod: (key: PerformancePeriodKey) => void;
  busy: boolean;
  onRefresh: () => void;
  range: string;
};

export default function PerfToolbar({ tab, onTab, periods, period, onPeriod, busy, onRefresh, range }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div role="tablist" aria-label="Performance views" className="flex w-full rounded-full border border-[#E6EBE8] bg-white p-1 sm:w-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            onClick={() => onTab(t.key)}
            className={`min-h-10 flex-1 rounded-full px-5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] sm:flex-none ${
              tab === t.key ? "bg-[#0E4D3A] text-white" : "text-[#6B7080] hover:text-[#1A1C21]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex min-w-0 items-center gap-2">
        {range ? <span className="hidden shrink-0 rounded-full border border-[#E6EBE8] bg-white px-4 py-2.5 text-[12.5px] font-medium text-[#3A3E4A] 2xl:inline-block">{range}</span> : null}
        {/* Five options do not fit at 280px: the group scrolls sideways instead of the page. */}
        <div role="group" aria-label="Time period" className="flex min-w-0 gap-1 overflow-x-auto rounded-full border border-[#E6EBE8] bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              disabled={busy}
              onClick={() => onPeriod(p.key)}
              className={`min-h-10 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60 ${
                period === p.key ? "bg-[#E7F5EE] text-[#0E4D3A]" : "text-[#6B7080] hover:text-[#1A1C21]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          aria-label="Refresh"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E6EBE8] bg-white text-[#3A3E4A] transition-colors hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60"
        >
          <svg className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
