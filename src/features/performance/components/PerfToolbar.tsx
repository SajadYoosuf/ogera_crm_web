"use client";

/** Tabs on the left, period and refresh on the right. Sits on the page background, no heavy chrome. */

import DateRangePicker from "@/components/DateRangePicker";
import { istToday, shiftDate } from "@/components/DatePicker";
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
  /** The picked dates while the period is "custom". */
  custom: { from: string; to: string } | null;
  onCustom: (range: { from: string; to: string } | null) => void;
};

/** Look-back choices only; the server accepts at most one year, so there is no "All time". */
function customPresets() {
  const today = istToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = shiftDate(monthStart, -1);
  return [
    { label: "Yesterday", from: shiftDate(today, -1), to: shiftDate(today, -1) },
    { label: "Last month", from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
    { label: "Last 90 days", from: shiftDate(today, -89), to: today },
    { label: "Last 12 months", from: shiftDate(today, -364), to: today },
  ];
}

export default function PerfToolbar({ tab, onTab, periods, period, onPeriod, busy, onRefresh, range, custom, onCustom }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <div role="tablist" aria-label="Performance views" className="crm-segment w-full sm:w-max sm:self-start xl:self-auto">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            onClick={() => onTab(t.key)}
            className="crm-segment-item"
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2 md:flex-nowrap">
        {range ? <span className="hidden shrink-0 rounded-full border border-[#E6EBE8] bg-white px-4 py-2.5 text-[12.5px] font-medium text-[#3A3E4A] 2xl:inline-block">{range}</span> : null}
        {/* Five options do not fit at 280px: the group scrolls sideways instead of the page. On phones the dates get their own line. */}
        <div role="group" aria-label="Time period" className="crm-segment basis-full md:basis-auto">
          {periods.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              disabled={busy}
              onClick={() => onPeriod(p.key)}
              className="crm-segment-item"
            >
              {p.label}
            </button>
          ))}
        </div>
        <DateRangePicker
          label="Custom date"
          bare
          emptyLabel="Custom date"
          from={custom?.from ?? ""}
          to={custom?.to ?? ""}
          presets={customPresets()}
          onChange={(from, to) => onCustom(from && to ? { from, to } : null)}
          className="min-w-0 flex-1 md:w-52 md:flex-none [&>button]:min-h-[54px] [&>button]:rounded-[14px]"
        />
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          aria-label="Refresh"
          className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[14px] border border-[#E6EBE8] bg-white text-[#3A3E4A] transition-colors hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60"
        >
          <svg className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
