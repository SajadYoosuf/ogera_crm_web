"use client";

/** The invoices: cards on phones, a table from md up. Every field of the Revenue Report is shown. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { formatDay } from "../../format";
import { rupees } from "../../sales/format";
import { METHOD_LABEL, PAYMENT_STATUS_LABEL } from "../query";
import { PAYMENT_STYLE } from "../statusStyle";
import type { RevenueReportRow } from "../types";

function StatusBadge({ row }: { row: RevenueReportRow }) {
  const style = PAYMENT_STYLE[row.status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: style.bg, color: style.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.bar }} aria-hidden="true" />
      {PAYMENT_STATUS_LABEL[row.status]}
    </span>
  );
}

function Assignee({ name }: { name: string | null }) {
  if (!name) return <span className="text-[#9AA0AC]">Unknown</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarTint(name)}`} aria-hidden="true">{initials(name)}</span>
      <span className="truncate">{name}</span>
    </span>
  );
}

const Dash = () => <span className="text-[#C2C6CE]">—</span>;
const CODE = "inline-block rounded-lg bg-[#0B3D2E] px-2 py-0.5 font-mono text-[11.5px] font-semibold tracking-tight text-[#CFF0DE]";
const methodLabel = (m: string | null) => (m ? METHOD_LABEL[m] ?? m : null);
const hasMoney = (value: string) => Number(value) > 0;

function MobileCard({ row, now }: { row: RevenueReportRow; now: Date }) {
  const progress = Number(row.invoice_amount) > 0 ? Math.min(100, (Number(row.paid_amount) / Number(row.invoice_amount)) * 100) : 100;
  const facts: [string, string, boolean][] = [
    ["Payment date", formatDay(row.payment_date, now), !!row.payment_date],
    ["Method", methodLabel(row.method) ?? "—", !!row.method],
    ["Due date", row.due_date ?? "—", !!row.due_date],
    ["Refunded", hasMoney(row.refunded_amount) ? rupees(row.refunded_amount) : "—", hasMoney(row.refunded_amount)],
  ];
  return (
    <li className="relative overflow-hidden rounded-3xl bg-white p-4 pl-5 ring-1 ring-[#DCE6E0]">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: PAYMENT_STYLE[row.status].bar }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className="flex flex-wrap gap-1.5">
          <span className={CODE}>{row.payment_code ?? "No payment"}</span>
          <span className={CODE}>{row.deal_code}</span>
        </span>
        <StatusBadge row={row} />
      </div>
      <p className="mt-3 break-words text-[15px] font-semibold text-[#1A1C21]">{row.customer_name}</p>
      <p className="text-xs text-[#8A8F9C]">{row.invoice_no}</p>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-['Sora',system-ui,sans-serif] text-[20px] font-bold tabular-nums text-[#0B3D2E]">{rupees(row.paid_amount)}</p>
        <p className="text-xs text-[#6B7080]">of {rupees(row.invoice_amount)}</p>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" role="img" aria-label={`${Math.round(progress)}% paid`}>
        <div className="h-full rounded-full" style={{ width: `${progress}%`, background: PAYMENT_STYLE[row.status].bar }} />
      </div>
      {hasMoney(row.balance_due) ? <p className="mt-1.5 text-xs font-medium text-[#B4233F]">{rupees(row.balance_due)} still due</p> : null}
      <div className="mt-3 text-[13px] text-[#3A3E4A]"><Assignee name={row.assigned_name} /></div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#EEF0F2] pt-3 text-xs">
        {facts.map(([label, value, has]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[#8A8F9C]">{label}</dt>
            <dd className={`mt-0.5 font-medium ${has ? "text-[#1A1C21]" : "text-[#C2C6CE]"}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-3.5 align-top text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";

export default function RevenueTable({ rows, loading }: { rows: RevenueReportRow[]; loading: boolean }) {
  const now = new Date();
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.id} row={row} now={now} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1240px] border-collapse">
          <caption className="sr-only">Revenue report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Payment</th>
              <th scope="col" className={TH}>Deal</th>
              <th scope="col" className={TH}>Invoice amount</th>
              <th scope="col" className={TH}>Paid amount</th>
              <th scope="col" className={TH}>Balance due</th>
              <th scope="col" className={TH}>Status</th>
              <th scope="col" className={TH}>Payment date</th>
              <th scope="col" className={TH}>Method</th>
              <th scope="col" className={TH}>Due date</th>
              <th scope="col" className={TH}>Refunded</th>
              <th scope="col" className={TH}>Sold by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                <td className={TD}>
                  {row.payment_code ? <span className={CODE}>{row.payment_code}</span> : <Dash />}
                  {row.payment_count > 1 ? <p className="mt-1 text-[11px] text-[#8A8F9C]">{row.payment_count} payments</p> : null}
                </td>
                <td className={`${TD} max-w-[230px]`}>
                  <span className={CODE}>{row.deal_code}</span>
                  <p className="mt-1.5 truncate font-semibold text-[#1A1C21]" title={row.customer_name}>{row.customer_name}</p>
                  <p className="truncate text-xs text-[#8A8F9C]">{row.invoice_no}</p>
                </td>
                <td className={`${TD} whitespace-nowrap font-semibold tabular-nums text-[#1A1C21]`}>{rupees(row.invoice_amount)}</td>
                <td className={`${TD} whitespace-nowrap font-semibold tabular-nums ${hasMoney(row.paid_amount) ? "text-[#157A44]" : ""}`}>{hasMoney(row.paid_amount) ? rupees(row.paid_amount) : <Dash />}</td>
                <td className={`${TD} whitespace-nowrap tabular-nums ${hasMoney(row.balance_due) ? "font-semibold text-[#B4233F]" : ""}`}>{hasMoney(row.balance_due) ? rupees(row.balance_due) : <Dash />}</td>
                <td className={TD}><StatusBadge row={row} /></td>
                <td className={`${TD} whitespace-nowrap`}>{row.payment_date ? formatDay(row.payment_date, now) : <Dash />}</td>
                <td className={`${TD} whitespace-nowrap`}>{methodLabel(row.method) ?? <Dash />}</td>
                <td className={`${TD} whitespace-nowrap`}>{row.due_date ?? <Dash />}</td>
                <td className={`${TD} whitespace-nowrap tabular-nums ${hasMoney(row.refunded_amount) ? "font-semibold text-[#4338CA]" : ""}`}>{hasMoney(row.refunded_amount) ? rupees(row.refunded_amount) : <Dash />}</td>
                <td className={`${TD} max-w-[170px]`}><Assignee name={row.assigned_name} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
