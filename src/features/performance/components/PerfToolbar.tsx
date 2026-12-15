"use client";

/** Tabs on the left, period and refresh on the right. Sits on the page background, no heavy chrome. */

import { buttonClass } from "@/components/ui";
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
      <div role="tablist" aria-label="Performance views" className="flex w-full gap-0.5 rounded-xl bg-navy-100/80 p-0.5 ring-1 ring-inset ring-navy-200/60 sm:w-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            onClick={() => onTab(t.key)}
            className={`min-h-10 flex-1 rounded-[10px] px-5 text-sm font-medium outline-none transition-[background-color,color,box-shadow] duration-150 focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:min-h-8 sm:flex-none ${
              tab === t.key ? "bg-white text-navy-900 shadow-card" : "text-navy-600 hover:text-navy-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex min-w-0 items-center gap-2">
        {range ? <span className="hidden shrink-0 text-[13px] tabular-nums text-navy-500 2xl:inline-block">{range}</span> : null}
        {/* Five options do not fit at 280px: the group scrolls sideways instead of the page. */}
        <div role="group" aria-label="Time period" className="flex min-w-0 gap-0.5 overflow-x-auto rounded-xl bg-navy-100/80 p-0.5 ring-1 ring-inset ring-navy-200/60 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              disabled={busy}
              onClick={() => onPeriod(p.key)}
              className={`min-h-10 shrink-0 whitespace-nowrap rounded-[10px] px-3.5 text-[13px] font-medium outline-none transition-[background-color,color,box-shadow] duration-150 focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-60 sm:min-h-8 ${
                period === p.key ? "bg-white text-navy-900 shadow-card" : "text-navy-600 hover:text-navy-900"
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
          className={buttonClass("secondary", "md", "size-11 shrink-0 px-0 sm:size-9")}
        >
          <svg className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
