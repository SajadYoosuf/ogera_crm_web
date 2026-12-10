"use client";

/** Team summary: hero band, the top performer, and each employee's follow-up workload. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { rupees } from "../../sales/format";
import ReportHero from "../../components/ReportHero";
import { rate } from "../format";
import type { PerformanceRow, PerformanceSummary } from "../types";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";
const n = (value: number | undefined) => (value ?? 0).toLocaleString("en-IN");

export function PerformanceHero({ summary, loading }: { summary: PerformanceSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="Who is working well: leads handled, follow-ups done, conversions and the sales each employee brought in."
      label="Total sales value"
      value={rupees(s?.sales_value)}
      sub={`${n(s?.sales_count)} sales by ${n(s?.employees)} employees`}
      loading={loading && !s}
      facts={[
        { label: "New-lead conversion rate", value: rate(s?.conversion_rate) },
        { label: "Contact rate", value: rate(s?.contact_rate) },
      ]}
      stats={[
        { label: "Assigned leads", value: n(s?.assigned_leads), sub: `${n(s?.contacted_leads)} contacted`, dot: "#EAB308" },
        { label: "Conversions", value: n(s?.converted_leads), sub: `${rate(s?.conversion_rate)} conversion`, dot: "#2DD4BF" },
        { label: "Completed follow-ups", value: n(s?.completed_followups), sub: "done in this period", dot: "#4ADE80" },
        { label: "Pending follow-ups", value: n(s?.pending_followups), sub: `${n(s?.overdue_followups)} overdue right now`, dot: "#FBBF24" },
      ]}
    />
  );
}

function Avatar({ name, size = "h-9 w-9 text-xs" }: { name: string; size?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-full font-bold ${size} ${avatarTint(name)}`} aria-hidden="true">{initials(name)}</span>;
}

export default function PerformanceInsights({ summary, rows, loading }: { summary: PerformanceSummary | null; rows: PerformanceRow[]; loading: boolean }) {
  const skeleton = loading && !summary;
  const top = summary?.top_employee ?? null;
  const topRow = top ? rows.find((r) => r.employee_id === top.employee_id) : undefined;
  const workload = rows.filter((r) => r.completed_followups + r.pending_followups > 0).slice(0, 6);
  const maxLoad = Math.max(1, ...workload.map((r) => r.completed_followups + r.pending_followups));

  return (
    <section aria-label="Highlights" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className={`${PANEL} relative overflow-hidden lg:col-span-2`}>
        <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#E7F5EE]" aria-hidden="true" />
        <h2 className={`${H2} relative`}>Top performer</h2>
        <p className="relative mt-0.5 text-xs text-[#6B7080]">Highest sales value in this period</p>
        {skeleton ? (
          <div className="mt-5 h-20 animate-pulse rounded-2xl bg-[#F0F0F3]" />
        ) : !top ? (
          <p className="relative mt-5 text-sm text-[#6B7080]">No sales or conversions in this period yet.</p>
        ) : (
          <div className="relative mt-5">
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={top.name} size="h-12 w-12 text-sm" />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold text-[#1A1C21]">{top.name}</p>
                <p className="truncate text-xs text-[#6B7080]">{topRow?.role_name ?? "Sales"}</p>
              </div>
            </div>
            <p className="mt-4 break-words font-['Sora',system-ui,sans-serif] text-[30px] font-bold leading-none tracking-[-0.02em] tabular-nums text-[#0B3D2E]">{rupees(top.sales_value)}</p>
            <p className="mt-1.5 text-xs text-[#6B7080]">
              {n(topRow?.sales_count)} sales · {n(top.converted_leads)} conversions{topRow ? ` · ${rate(topRow.conversion_rate)} conversion` : ""}
            </p>
          </div>
        )}
      </div>

      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className={H2}>Follow-up workload</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">Completed in this period against still pending</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-8 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : workload.length === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No follow-ups to show.</p>
        ) : (
          <ul className="mt-5 space-y-3.5">
            {workload.map((r) => (
              <li key={r.employee_id} className="flex min-w-0 items-center gap-3">
                <Avatar name={r.name} size="h-8 w-8 text-[11px]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate font-medium text-[#1A1C21]">{r.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-[#6B7080]">
                      <span className="font-semibold text-[#157A44]">{r.completed_followups} done</span> · <span className="font-semibold text-[#9A5B05]">{r.pending_followups} pending</span>
                      {r.overdue_followups > 0 ? <span className="font-semibold text-[#B4233F]"> ({r.overdue_followups} overdue)</span> : null}
                    </span>
                  </div>
                  <div className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[#EEF3F0]" style={{ width: `${((r.completed_followups + r.pending_followups) / maxLoad) * 100}%`, minWidth: 8 }}>
                    <span className="h-full bg-[#22A862]" style={{ flex: r.completed_followups }} />
                    <span className="h-full bg-[#F59E0B]" style={{ flex: r.pending_followups }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
