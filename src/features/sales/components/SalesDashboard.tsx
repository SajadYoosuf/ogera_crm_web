"use client";

/**
 * The summary strip at the top of the Sales page, one compact row:
 *   Revenue for the period (with a tiny trend and the change from the period before),
 *   money collected, money still owed, and where the orders stand.
 *
 * The period follows the list's date filter (this month when none is set) and the branch filter.
 * Choosing an order status in the Orders tile filters the list below to it.
 */

import { Hourglass, IndianRupee, PackageCheck, Wallet } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";
import { SUMMARY_GRID, SummaryBar, SummaryChange, SummarySkeleton, SummaryTile, cn, formatCompact } from "@/components/ui";
import type { OrderStatus } from "../types";
import { ORDER_STATUS_LABEL } from "./SaleBadges";
import { periodLabel } from "../summary";
import type { SalesSummaryData } from "../hooks/useSalesSummary";

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;

const ORDER_SEGMENTS: { status: OrderStatus; color: string }[] = [
  { status: "placed", color: "bg-navy-300" },
  { status: "confirmed", color: "bg-info-600" },
  { status: "delivered", color: "bg-brand-600" },
  { status: "cancelled", color: "bg-danger-600/70" },
];

function TinyTrend({ values }: { values: number[] }) {
  if (values.length < 2 || !values.some((v) => v > 0)) return null;
  return (
    <div aria-hidden="true" className="h-7 w-20 shrink-0 sm:w-24">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={values.map((value, index) => ({ index, value }))} margin={{ top: 2, right: 0, bottom: 2, left: 0 }} accessibilityLayer={false}>
          <defs>
            <linearGradient id="sales-strip-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="value" stroke="#34d399" strokeWidth={1.75} fill="url(#sales-strip-fill)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function SalesDashboard({
  data,
  loading,
  error,
  onRetry,
  activeStatus,
  onPickStatus,
}: {
  data: SalesSummaryData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  activeStatus?: OrderStatus;
  onPickStatus: (status: OrderStatus | undefined) => void;
}) {
  if (error && !data) {
    return (
      <p role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">
        The sales summary could not be loaded. {error}
        <button type="button" onClick={onRetry} className="tap font-medium underline">Try again</button>
      </p>
    );
  }
  if (!data) return <SummarySkeleton />;

  const { current, previous, trend, period, complete } = data;
  const label = periodLabel(period);
  const collectedShare = current.revenue > 0 ? (current.collected / current.revenue) * 100 : 0;
  const orders = ORDER_SEGMENTS.reduce((sum, s) => sum + current.byOrderStatus[s.status], 0);
  const average = current.count > 0 ? current.revenue / current.count : 0;

  return (
    <section aria-label={`Sales summary, ${label}`} aria-busy={loading} className={cn("space-y-1.5 transition-opacity", loading && "opacity-70")}>
      <div className={SUMMARY_GRID}>
        <SummaryTile
          tone="dark"
          icon={IndianRupee} label={`Revenue, ${label === "This month" ? "this month" : label}`}
          value={
            <span className="flex items-end justify-between gap-3">
              <span className="truncate" title={rupees(current.revenue)}>{rupees(current.revenue)}</span>
              <span className="hidden xl:block"><TinyTrend values={trend.map((p) => p.revenue)} /></span>
            </span>
          }
          aside={<SummaryChange current={current.revenue} previous={previous.revenue} onDark />}
          hint={`${current.count} ${current.count === 1 ? "sale" : "sales"}, average ${rupees(average)}. Before: ₹${formatCompact(Math.round(previous.revenue))}`}
        />

        <SummaryTile icon={Wallet} label="Collected" value={rupees(current.collected)} hint={`${Math.round(collectedShare)}% of revenue`}>
          <SummaryBar percent={collectedShare} label="Share of revenue collected" />
        </SummaryTile>

        <SummaryTile
          icon={Hourglass} label="Outstanding"
          tone={current.outstanding > 0 ? "warning" : "default"}
          value={rupees(current.outstanding)}
          valueClassName={current.outstanding > 0 ? "text-warning-600" : undefined}
          hint={current.unpaid + current.partial === 0 ? "Every sale is paid in full" : `${current.unpaid} unpaid, ${current.partial} part paid`}
        />

        <SummaryTile
          icon={PackageCheck} label="Orders"
          value={
            <span className="flex items-center gap-3">
              {orders.toLocaleString("en-IN")}
              <span className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
                {orders > 0 && ORDER_SEGMENTS.map((s) => {
                  const n = current.byOrderStatus[s.status];
                  return n > 0 ? <span key={s.status} className={cn("h-full", s.color)} style={{ width: `${(n / orders) * 100}%` }} /> : null;
                })}
              </span>
            </span>
          }
        >
          <ul className="m-0 mt-0.5 flex list-none flex-wrap gap-x-1 gap-y-0.5 p-0" aria-label="Orders by status. Choose one to filter the list.">
            {ORDER_SEGMENTS.map((s) => {
              const pressed = activeStatus === s.status;
              return (
                <li key={s.status}>
                  <button
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => onPickStatus(pressed ? undefined : s.status)}
                    title={`Show ${ORDER_STATUS_LABEL[s.status].toLowerCase()} orders`}
                    className={cn(
                      "relative inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] before:absolute before:-inset-x-0.5 before:-inset-y-1.5 before:content-['']  leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40",
                      pressed ? "bg-brand-50 font-medium text-navy-900 ring-1 ring-inset ring-brand-600/40" : "text-navy-600 hover:bg-navy-50",
                    )}
                  >
                    <span aria-hidden="true" className={cn("size-1.5 rounded-full", s.color)} />
                    <span className="tabular-nums font-semibold text-navy-900">{current.byOrderStatus[s.status]}</span>
                    {ORDER_STATUS_LABEL[s.status]}
                  </button>
                </li>
              );
            })}
          </ul>
        </SummaryTile>
      </div>

      {!complete && (
        <p className="text-xs text-navy-500">This period has more sales than the summary reads at once, so the figures cover the latest 5,000. Pick a shorter date range for exact totals.</p>
      )}
    </section>
  );
}
