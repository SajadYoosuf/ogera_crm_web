"use client";

/** One row per employee: cards on phones, a table from md up. Every field of the report is shown. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { rupees } from "../../sales/format";
import { rate } from "../format";
import type { PerformanceRow } from "../types";

const RANK_STYLE = ["bg-[#F5C84C] text-[#5C4300]", "bg-[#D5DBE3] text-[#3A4250]", "bg-[#E8B58C] text-[#5A3414]"];
const rankClass = (rank: number) => RANK_STYLE[rank - 1] ?? "bg-[#EEF6F1] text-[#0B3D2E]";

function Person({ row }: { row: PerformanceRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${rankClass(row.rank)}`} title={`Rank ${row.rank}`}>{row.rank}</span>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarTint(row.name)}`} aria-hidden="true">{initials(row.name)}</span>
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[#1A1C21]">{row.name}</span>
        <span className="block truncate text-xs text-[#8A8F9C]">{row.role_name}</span>
      </span>
    </span>
  );
}

function RateBar({ value }: { value: number | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
        <span className="block h-full rounded-full bg-[#0E7A4F]" style={{ width: `${Math.min(100, value ?? 0)}%` }} />
      </span>
      <span className="font-semibold tabular-nums text-[#1A1C21]">{rate(value)}</span>
    </span>
  );
}

const Pending = ({ row }: { row: PerformanceRow }) => (
  <>
    <span className="font-semibold tabular-nums text-[#1A1C21]">{row.pending_followups}</span>
    {row.overdue_followups > 0 ? <span className="ml-1.5 rounded-full bg-[#FDECEC] px-2 py-0.5 text-[11px] font-semibold text-[#B4233F]">{row.overdue_followups} overdue</span> : null}
  </>
);

function MobileCard({ row }: { row: PerformanceRow }) {
  const metrics: [string, string][] = [
    ["Assigned leads", String(row.assigned_leads)],
    ["Contacted leads", `${row.contacted_leads}${row.contact_rate == null ? "" : ` (${row.contact_rate}%)`}`],
    ["Completed follow-ups", String(row.completed_followups)],
    ["Conversions", String(row.converted_leads)],
  ];
  return (
    <li className="rounded-3xl bg-white p-4 ring-1 ring-[#DCE6E0]">
      <Person row={row} />
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[#8A8F9C]">Total sales value</p>
          <p className="truncate font-['Sora',system-ui,sans-serif] text-[22px] font-bold tabular-nums text-[#0B3D2E]">{rupees(row.sales_value)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-[#8A8F9C]">New-lead conversion rate</p>
          <p className="text-[18px] font-bold tabular-nums text-[#1A1C21]">{rate(row.conversion_rate)}</p>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#0E7A4F]" style={{ width: `${Math.min(100, row.conversion_rate ?? 0)}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-[#EEF0F2] pt-3 text-xs">
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[#8A8F9C]">{label}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-[#1A1C21]">{value}</dd>
          </div>
        ))}
        <div className="col-span-2 min-w-0">
          <dt className="text-[#8A8F9C]">Pending follow-ups</dt>
          <dd className="mt-0.5 text-[15px]"><Pending row={row} /></dd>
        </div>
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-4 align-middle text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";
const NUM = `${TD} whitespace-nowrap font-semibold tabular-nums text-[#1A1C21]`;

export default function PerformanceTable({ rows, loading }: { rows: PerformanceRow[]; loading: boolean }) {
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.employee_id} row={row} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1080px] border-collapse">
          <caption className="sr-only">Employee performance report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Employee</th>
              <th scope="col" className={TH}>Assigned leads</th>
              <th scope="col" className={TH}>Contacted leads</th>
              <th scope="col" className={TH}>Completed follow-ups</th>
              <th scope="col" className={TH}>Pending follow-ups</th>
              <th scope="col" className={TH}>Conversions</th>
              <th scope="col" className={TH}>New-lead conversion rate</th>
              <th scope="col" className={TH}>Total sales value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.employee_id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                <td className={`${TD} max-w-[260px]`}><Person row={row} /></td>
                <td className={NUM}>{row.assigned_leads}</td>
                <td className={NUM}>{row.contacted_leads}{row.contact_rate != null ? <span className="ml-1.5 text-xs font-normal text-[#8A8F9C]">{row.contact_rate}%</span> : null}</td>
                <td className={NUM}>{row.completed_followups}</td>
                <td className={`${TD} whitespace-nowrap`}><Pending row={row} /></td>
                <td className={NUM}>{row.converted_leads}</td>
                <td className={`${TD} whitespace-nowrap`}><RateBar value={row.conversion_rate} /></td>
                <td className={`${TD} whitespace-nowrap font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#0B3D2E]`}>
                  {rupees(row.sales_value)}
                  <span className="block font-sans text-xs font-normal text-[#8A8F9C]">{row.sales_count} sales</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
