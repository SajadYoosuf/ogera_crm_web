"use client";

/** Revenue summary: the hero band, then payment status (with money) and payment methods. */

import { rupees } from "../../sales/format";
import ReportHero from "../../components/ReportHero";
import { PAYMENT_STATUS_LABEL } from "../query";
import { PAYMENT_STYLE } from "../statusStyle";
import type { PaymentStatus, RevenueReportSummary } from "../types";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";
const ORDER: PaymentStatus[] = ["paid", "partial", "unpaid", "refunded"];

const countOf = (s: RevenueReportSummary | null, status: PaymentStatus) => s?.by_status.find((e) => e.status === status)?.count ?? 0;

export function RevenueHero({ summary, loading }: { summary: RevenueReportSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="How much was invoiced, how much has actually been received, and how much is still to collect."
      label="Revenue collected"
      value={rupees(s?.collected)}
      sub="Received against invoices in this period"
      loading={loading && !s}
      facts={[
        { label: "Invoiced", value: rupees(s?.invoiced) },
        { label: "Collection rate", value: s?.collection_rate == null ? "—" : `${s.collection_rate}%` },
      ]}
      stats={[
        { label: "Invoices", value: String(s?.total ?? 0), sub: `${countOf(s, "paid")} paid in full`, dot: "#E7F5EE" },
        { label: "Outstanding", value: rupees(s?.outstanding), sub: `${countOf(s, "unpaid")} unpaid · ${countOf(s, "partial")} partly paid`, dot: "#FBBF24" },
        { label: "Refunded", value: rupees(s?.refunded), sub: `${countOf(s, "refunded")} cancelled after payment`, dot: "#818CF8" },
        { label: "Fully paid", value: String(countOf(s, "paid")), sub: `of ${s?.total ?? 0} invoices`, dot: "#4ADE80" },
      ]}
    />
  );
}

export default function RevenueSummary({ summary, loading }: { summary: RevenueReportSummary | null; loading: boolean }) {
  const s = summary;
  const skeleton = loading && !s;
  const total = s?.total ?? 0;
  const methods = s?.by_method ?? [];
  const maxMethod = Math.max(1, ...methods.map((m) => Number(m.amount)));

  return (
    <section aria-label="Breakdown" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className={H2}>Payment status</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">{total} invoices · what is paid, owed or refunded</p>
        {skeleton ? (
          <div className="mt-5 h-4 animate-pulse rounded-full bg-[#F0F0F3]" />
        ) : total === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No invoices in this period.</p>
        ) : (
          <>
            <div className="mt-5 flex h-4 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Payment status distribution">
              {ORDER.map((status) => (
                <span key={status} style={{ width: `${(countOf(s, status) / total) * 100}%`, background: PAYMENT_STYLE[status].bar }} className="h-full first:rounded-l-full last:rounded-r-full" />
              ))}
            </div>
            <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ORDER.map((status) => {
                const entry = s?.by_status.find((e) => e.status === status);
                return (
                  <li key={status} className="flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px]" style={{ background: PAYMENT_STYLE[status].bg }}>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PAYMENT_STYLE[status].bar }} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate font-medium" style={{ color: PAYMENT_STYLE[status].text }}>{PAYMENT_STATUS_LABEL[status]}</span>
                    {status !== "paid" ? <span className="truncate text-xs tabular-nums text-[#5F6672]">{rupees(entry?.amount)}</span> : null}
                    <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{entry?.count ?? 0}</span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className={`${PANEL} lg:col-span-2`}>
        <h2 className={H2}>Payment methods</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">How the money came in</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : methods.length === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No payments received.</p>
        ) : (
          <ol className="mt-5 space-y-4">
            {methods.map((m, i) => (
              <li key={m.method} className="flex min-w-0 items-center gap-3">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-[#0B3D2E] text-white" : "bg-[#E7F5EE] text-[#0E4D3A]"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate font-medium text-[#1A1C21]">{m.label} <span className="font-normal text-[#8A8F9C]">· {m.count}</span></span>
                    <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{rupees(m.amount)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]">
                    <div className="h-full rounded-full bg-[#0E7A4F]" style={{ width: `${(Number(m.amount) / maxMethod) * 100}%` }} />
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
