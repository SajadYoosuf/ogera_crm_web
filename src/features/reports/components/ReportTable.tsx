"use client";

/** The report rows: cards on phones, a table from md up. Every field of the Lead Report is shown. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { formatDateTime, formatDay, responseTime } from "../format";
import { statusStyle } from "../statusStyle";
import type { LeadReportRow } from "../types";

function StatusBadge({ row }: { row: LeadReportRow }) {
  const style = statusStyle(row.status);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: style.bg, color: style.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.bar }} aria-hidden="true" />
      {row.status_label}
    </span>
  );
}

function Assignee({ name }: { name: string | null }) {
  if (!name) return <span className="text-[#9AA0AC]">Unassigned</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarTint(name)}`} aria-hidden="true">{initials(name)}</span>
      <span className="truncate">{name}</span>
    </span>
  );
}

const Dash = () => <span className="text-[#C2C6CE]">—</span>;

const CODE = "inline-block rounded-lg bg-[#0B3D2E] px-2 py-0.5 font-mono text-[11.5px] font-semibold tracking-tight text-[#CFF0DE]";

function MobileCard({ row, now }: { row: LeadReportRow; now: Date }) {
  const wait = responseTime(row.created_at, row.first_contact_at);
  const timeline: [string, string, boolean][] = [
    ["Created", formatDateTime(row.created_at, now), true],
    ["First contact", formatDateTime(row.first_contact_at, now), !!row.first_contact_at],
    ["Converted", formatDay(row.converted_at, now), !!row.converted_at],
    ["Lost", formatDay(row.lost_at, now), !!row.lost_at],
    ["Updated", formatDay(row.updated_at, now), true],
  ];
  return (
    <li className="relative overflow-hidden rounded-3xl bg-white p-4 pl-5 ring-1 ring-[#DCE6E0]">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: statusStyle(row.status).bar }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className={CODE}>{row.lead_code}</span>
        <StatusBadge row={row} />
      </div>
      <p className="mt-3 break-words text-[15px] font-semibold text-[#1A1C21]">{row.customer_name ?? "No name"}</p>
      <p className="mt-0.5 break-all text-[13px] text-[#3A3E4A]">{row.phone ?? "—"}</p>
      <p className="break-all text-[13px] text-[#6B7080]">{row.email ?? "—"}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#3A3E4A]">
        <span className="rounded-lg bg-[#EEF6F1] px-2 py-0.5 text-xs font-medium">{row.source_name ?? "No source"}</span>
        <Assignee name={row.assigned_name} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#EEF0F2] pt-3 text-xs">
        {timeline.map(([label, value, has]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[#8A8F9C]">{label}</dt>
            <dd className={`mt-0.5 font-medium ${has ? "text-[#1A1C21]" : "text-[#C2C6CE]"}`}>
              {value}{label === "First contact" && wait ? <span className="ml-1 font-normal text-[#8A8F9C]">(+{wait})</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-3.5 align-top text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";

export default function ReportTable({ rows, loading }: { rows: LeadReportRow[]; loading: boolean }) {
  const now = new Date();
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.id} row={row} now={now} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1040px] border-collapse">
          <caption className="sr-only">Lead report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Lead ID</th>
              <th scope="col" className={TH}>Customer</th>
              <th scope="col" className={TH}>Source</th>
              <th scope="col" className={TH}>Status</th>
              <th scope="col" className={TH}>Assigned to</th>
              <th scope="col" className={TH}>Created</th>
              <th scope="col" className={TH}>First contact</th>
              <th scope="col" className={TH}>Converted</th>
              <th scope="col" className={TH}>Lost</th>
              <th scope="col" className={TH}>Updated</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const wait = responseTime(row.created_at, row.first_contact_at);
              return (
                <tr key={row.id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                  <td className={TD}><span className={CODE}>{row.lead_code}</span></td>
                  <td className={`${TD} max-w-[240px]`}>
                    <p className="truncate font-semibold text-[#1A1C21]">{row.customer_name ?? "No name"}</p>
                    <p className="mt-0.5 truncate text-xs text-[#3A3E4A]">{row.phone ?? "—"}</p>
                    <p className="truncate text-xs text-[#8A8F9C]">{row.email ?? "—"}</p>
                  </td>
                  <td className={TD}>{row.source_name ?? <Dash />}</td>
                  <td className={TD}><StatusBadge row={row} /></td>
                  <td className={`${TD} max-w-[170px]`}><Assignee name={row.assigned_name} /></td>
                  <td className={`${TD} whitespace-nowrap`}>{formatDateTime(row.created_at, now)}</td>
                  <td className={`${TD} whitespace-nowrap`}>
                    {row.first_contact_at ? (
                      <>
                        {formatDateTime(row.first_contact_at, now)}
                        {wait ? <p className="mt-0.5 text-xs text-[#0E7A4F]">after {wait}</p> : null}
                      </>
                    ) : <Dash />}
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>{row.converted_at ? formatDay(row.converted_at, now) : <Dash />}</td>
                  <td className={`${TD} whitespace-nowrap`}>{row.lost_at ? formatDay(row.lost_at, now) : <Dash />}</td>
                  <td className={`${TD} whitespace-nowrap`}>{formatDay(row.updated_at, now)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
