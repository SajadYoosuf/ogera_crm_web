"use client";

/** Lead report summary: the hero band, then the status distribution and the source breakdown. */

import { percent } from "../format";
import { statusStyle } from "../statusStyle";
import type { LeadReportSummary } from "../types";
import ReportHero from "./ReportHero";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";

export function LeadHero({ summary, loading }: { summary: LeadReportSummary | null; loading: boolean }) {
  const s = summary;
  const total = s?.total ?? 0;
  return (
    <ReportHero
      description="How many enquiries came in, and where each one stands now."
      label="Enquiries"
      value={total.toLocaleString("en-IN")}
      sub="created in this period"
      loading={loading && !s}
      stats={[
        { label: "Contacted", value: (s?.contacted ?? 0).toLocaleString("en-IN"), sub: `${percent(s?.contacted ?? 0, total)} reached`, dot: "#EAB308" },
        { label: "Converted", value: (s?.converted ?? 0).toLocaleString("en-IN"), sub: `${percent(s?.converted ?? 0, total)} conversion`, dot: "#2DD4BF" },
        { label: "Lost", value: (s?.lost ?? 0).toLocaleString("en-IN"), sub: `${percent(s?.lost ?? 0, total)} of enquiries`, dot: "#9AA0AC" },
        { label: "Still open", value: (s?.open ?? 0).toLocaleString("en-IN"), sub: `${s?.not_contacted ?? 0} not contacted yet`, dot: "#60A5FA" },
      ]}
    />
  );
}

export default function ReportSummary({ summary, loading }: { summary: LeadReportSummary | null; loading: boolean }) {
  const s = summary;
  const total = s?.total ?? 0;
  const skeleton = loading && !s;
  const topSources = (s?.by_source ?? []).slice(0, 5);
  const maxSource = Math.max(1, ...topSources.map((row) => row.count));

  return (
    <section aria-label="Breakdown" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className="font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]">Where enquiries stand</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">Current status of every enquiry in this period</p>
        {skeleton ? (
          <div className="mt-5 h-4 animate-pulse rounded-full bg-[#F0F0F3]" />
        ) : total === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No enquiries in this period.</p>
        ) : (
          <>
            <div className="mt-5 flex h-4 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Status distribution">
              {s!.by_status.map((row) => (
                <span key={row.status} title={`${row.label}: ${row.count}`} style={{ width: `${(row.count / total) * 100}%`, background: statusStyle(row.status).bar, minWidth: 4 }} className="h-full first:rounded-l-full last:rounded-r-full" />
              ))}
            </div>
            <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {s!.by_status.map((row) => (
                <li key={row.status} className="flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px]" style={{ background: statusStyle(row.status).bg }}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: statusStyle(row.status).bar }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium" style={{ color: statusStyle(row.status).text }}>{row.label}</span>
                  <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{row.count}</span>
                  <span className="w-9 text-right text-xs tabular-nums text-[#5F6672]">{percent(row.count, total)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className={`${PANEL} lg:col-span-2`}>
        <h2 className="font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]">Top sources</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">Where the enquiries came from</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : topSources.length === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No data yet.</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {topSources.map((row, i) => (
              <li key={row.source_id ?? "none"} className="flex min-w-0 items-center gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-[#0B3D2E] text-white" : "bg-[#E7F5EE] text-[#0E4D3A]"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate font-medium text-[#1A1C21]">{row.source_name ?? "No source"}</span>
                    <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{row.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]">
                    <div className="h-full rounded-full bg-[#0E7A4F]" style={{ width: `${(row.count / maxSource) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
