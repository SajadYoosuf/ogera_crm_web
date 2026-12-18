"use client";

/** The deals: cards on phones, a table from md up. Every field of the Sales Report is shown. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { todayIso } from "@/lib/shared/format";
import { formatDay } from "../../format";
import { formatDateOnly, isOverdue, rupees } from "../format";
import { DEAL_STYLE } from "../statusStyle";
import type { SalesReportRow } from "../types";

const LABEL = { open: "Open", won: "Won", lost: "Lost" } as const;

function StatusBadge({ row }: { row: SalesReportRow }) {
  const style = DEAL_STYLE[row.status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: style.bg, color: style.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.bar }} aria-hidden="true" />
      {LABEL[row.status]}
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

function MobileCard({ row, now, today }: { row: SalesReportRow; now: Date; today: string }) {
  const late = isOverdue(row.expected_closing_date, row.status, today);
  const facts: [string, string, boolean][] = [
    ["Created", formatDay(row.created_at, now), true],
    ["Expected close", formatDateOnly(row.expected_closing_date, now), !!row.expected_closing_date],
    ["Actual close", formatDay(row.closed_at, now), !!row.closed_at],
    ["Final amount", rupees(row.final_amount), !!row.final_amount],
  ];
  return (
    <li className="relative overflow-hidden rounded-3xl bg-white p-4 pl-5 ring-1 ring-[#DCE6E0]">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: DEAL_STYLE[row.status].bar }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-wrap gap-1.5"><span className={CODE}>{row.deal_code}</span><span className={CODE}>{row.customer_code}</span></span>
        <StatusBadge row={row} />
      </div>
      <p className="mt-3 break-words text-[15px] font-semibold text-[#1A1C21]">{row.deal_name}</p>
      <p className="mt-1 font-['Sora',system-ui,sans-serif] text-[20px] font-bold text-[#0E4D3A] tabular-nums">{rupees(row.deal_value)}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#3A3E4A]">
        <span className="rounded-lg bg-[#EEF6F1] px-2 py-0.5 text-xs font-medium">{row.stage}</span>
        <Assignee name={row.assigned_name} />
      </div>
      {row.product ? <p className="mt-2 break-words text-xs text-[#6B7080]">{row.product}</p> : null}
      {row.lost_reason ? <p className="mt-2 rounded-lg bg-[#FDECEC] px-2.5 py-1.5 text-xs font-medium text-[#B42323]">Lost: {row.lost_reason}</p> : null}
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#EEF0F2] pt-3 text-xs">
        {facts.map(([label, value, has]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[#8A8F9C]">{label}</dt>
            <dd className={`mt-0.5 font-medium ${has ? (label === "Expected close" && late ? "text-[#B42323]" : "text-[#1A1C21]") : "text-[#C2C6CE]"}`}>
              {value}{label === "Expected close" && late ? " (overdue)" : ""}
            </dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-3.5 align-top text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";

export default function SalesTable({ rows, loading }: { rows: SalesReportRow[]; loading: boolean }) {
  const now = new Date();
  const today = todayIso();
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.id} row={row} now={now} today={today} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1280px] border-collapse">
          <caption className="sr-only">Sales report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Deal</th>
              <th scope="col" className={TH}>Lead / Customer</th>
              <th scope="col" className={TH}>Deal value</th>
              <th scope="col" className={TH}>Status</th>
              <th scope="col" className={TH}>Sales stage</th>
              <th scope="col" className={TH}>Assigned to</th>
              <th scope="col" className={TH}>Product / service</th>
              <th scope="col" className={TH}>Created</th>
              <th scope="col" className={TH}>Expected close</th>
              <th scope="col" className={TH}>Actual close</th>
              <th scope="col" className={TH}>Final amount</th>
              <th scope="col" className={TH}>Lost reason</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const late = isOverdue(row.expected_closing_date, row.status, today);
              return (
                <tr key={row.id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                  <td className={`${TD} max-w-[230px]`}>
                    <span className={CODE}>{row.deal_code}</span>
                    <p className="mt-1.5 truncate font-semibold text-[#1A1C21]" title={row.deal_name}>{row.deal_name}</p>
                  </td>
                  <td className={TD}><span className={CODE}>{row.customer_code}</span></td>
                  <td className={`${TD} whitespace-nowrap font-semibold tabular-nums text-[#1A1C21]`}>{rupees(row.deal_value)}</td>
                  <td className={TD}><StatusBadge row={row} /></td>
                  <td className={`${TD} whitespace-nowrap`}>{row.stage}</td>
                  <td className={`${TD} max-w-[170px]`}><Assignee name={row.assigned_name} /></td>
                  <td className={`${TD} max-w-[200px]`}>{row.product ? <span className="line-clamp-2 break-words">{row.product}</span> : <Dash />}</td>
                  <td className={`${TD} whitespace-nowrap`}>{formatDay(row.created_at, now)}</td>
                  <td className={`${TD} whitespace-nowrap ${late ? "font-semibold text-[#B42323]" : ""}`}>
                    {row.expected_closing_date ? formatDateOnly(row.expected_closing_date, now) : <Dash />}
                    {late ? <p className="text-[11px] font-medium">overdue</p> : null}
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>{row.closed_at ? formatDay(row.closed_at, now) : <Dash />}</td>
                  <td className={`${TD} whitespace-nowrap font-semibold tabular-nums ${row.final_amount ? "text-[#157A44]" : ""}`}>{row.final_amount ? rupees(row.final_amount) : <Dash />}</td>
                  <td className={`${TD} max-w-[200px]`}>{row.lost_reason ? <span className="line-clamp-2 break-words text-[#B42323]">{row.lost_reason}</span> : <Dash />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
