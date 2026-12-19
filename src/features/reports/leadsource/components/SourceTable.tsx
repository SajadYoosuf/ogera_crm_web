"use client";

/** One row per lead source: cards on phones, a table from md up. Every field of the report is shown. */

import { rupees } from "../../sales/format";
import { rate, waitLabel } from "../format";
import type { SourceRow } from "../types";

const RANK_STYLE = ["bg-[#F5C84C] text-[#5C4300]", "bg-[#D5DBE3] text-[#3A4250]", "bg-[#E8B58C] text-[#5A3414]"];
const rankClass = (rank: number) => RANK_STYLE[rank - 1] ?? "bg-[#EEF6F1] text-[#0B3D2E]";

function Name({ row }: { row: SourceRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${rankClass(row.rank)}`} title={`Rank ${row.rank}`}>{row.rank}</span>
      <span className={`min-w-0 truncate font-semibold ${row.leads === 0 ? "text-[#9AA0AC]" : "text-[#1A1C21]"}`}>{row.name}</span>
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

function MobileCard({ row }: { row: SourceRow }) {
  const metrics: [string, string][] = [
    ["Leads", `${row.leads}${row.share == null ? "" : ` (${row.share}%)`}`],
    ["Contacted", `${row.contacted_leads}${row.contact_rate == null ? "" : ` (${row.contact_rate}%)`}`],
    ["Converted", String(row.converted_leads)],
    ["Lost", String(row.lost_leads)],
    ["Still open", String(row.open_leads)],
    ["First reply", waitLabel(row.avg_first_reply_minutes)],
  ];
  return (
    <li className="rounded-3xl bg-white p-4 ring-1 ring-[#DCE6E0]">
      <Name row={row} />
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[#8A8F9C]">Sales value</p>
          <p className="truncate font-['Sora',system-ui,sans-serif] text-[22px] font-bold tabular-nums text-[#0B3D2E]">{rupees(row.sales_value)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-[#8A8F9C]">Conversion rate</p>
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
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-4 align-middle text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";
const NUM = `${TD} whitespace-nowrap font-semibold tabular-nums text-[#1A1C21]`;

export default function SourceTable({ rows, loading }: { rows: SourceRow[]; loading: boolean }) {
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.source_id ?? "none"} row={row} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1080px] border-collapse">
          <caption className="sr-only">Lead source report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Source</th>
              <th scope="col" className={TH}>Leads</th>
              <th scope="col" className={TH}>Contacted</th>
              <th scope="col" className={TH}>Converted</th>
              <th scope="col" className={TH}>Conversion rate</th>
              <th scope="col" className={TH}>Lost</th>
              <th scope="col" className={TH}>Still open</th>
              <th scope="col" className={TH}>First reply</th>
              <th scope="col" className={TH}>Sales value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.source_id ?? "none"} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                <td className={`${TD} max-w-[260px]`}><Name row={row} /></td>
                <td className={NUM}>{row.leads}{row.share != null ? <span className="ml-1.5 text-xs font-normal text-[#8A8F9C]">{row.share}%</span> : null}</td>
                <td className={NUM}>{row.contacted_leads}{row.contact_rate != null ? <span className="ml-1.5 text-xs font-normal text-[#8A8F9C]">{row.contact_rate}%</span> : null}</td>
                <td className={NUM}>{row.converted_leads}</td>
                <td className={`${TD} whitespace-nowrap`}><RateBar value={row.conversion_rate} /></td>
                <td className={NUM}>{row.lost_leads}</td>
                <td className={NUM}>{row.open_leads}</td>
                <td className={`${TD} whitespace-nowrap`}>{waitLabel(row.avg_first_reply_minutes)}</td>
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
