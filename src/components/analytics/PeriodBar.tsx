"use client";

/** Period presets plus a custom range. The choice lives in the URL, so a link shares the exact view. */

import { useState } from "react";
import { todayIso } from "@/lib/shared/format";
import { PERIOD_OPTIONS } from "@/features/performance-analytics/query";
import type { PeriodQuery } from "@/features/performance-analytics/types";

type Props = { value: PeriodQuery; onChange: (next: PeriodQuery) => void; busy: boolean; onRefresh: () => void };

export default function PeriodBar({ value, onChange, busy, onRefresh }: Props) {
  const [from, setFrom] = useState(value.from ?? "");
  const [to, setTo] = useState(value.to ?? "");
  const [open, setOpen] = useState(value.period === "custom");
  const invalid = !from || !to || from > to;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 items-center gap-2">
        {/* Six options do not fit at 280px: the group scrolls sideways instead of the page. */}
        <div role="group" aria-label="Time period" className="crm-segment">
          {PERIOD_OPTIONS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={value.period === p.key}
              onClick={() => { setOpen(false); onChange({ period: p.key }); }}
              className="crm-segment-item"
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={value.period === "custom"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="crm-segment-item"
          >
            Custom
          </button>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={busy}
          aria-label="Refresh"
          className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-[14px] border border-[#E6EBE8] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60"
        >
          <svg className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5" />
          </svg>
        </button>
      </div>

      {open ? (
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 sm:w-44">
            <span className="crm-field-label">From</span>
            <input type="date" className="crm-input w-full" value={from} max={to || todayIso()} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="min-w-0 sm:w-44">
            <span className="crm-field-label">To</span>
            <input type="date" className="crm-input w-full" value={to} min={from || undefined} max={todayIso()} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={invalid}
            onClick={() => onChange({ period: "custom", from, to })}
            className="min-h-11 rounded-full border border-[#E6EBE8] bg-white px-5 text-[13px] font-semibold text-[#0E4D3A] hover:bg-[#F4FBF7] disabled:opacity-50"
          >
            Apply range
          </button>
        </div>
      ) : null}
    </div>
  );
}
