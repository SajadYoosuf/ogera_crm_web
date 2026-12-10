"use client";

import { formatValue } from "../kpi";
import { BarRows, Columns } from "../components/charts";
import { Card, DrillValue, Note, Stat } from "../components/ui";
import type { SalesData } from "../types";

export default function SalesTab({ data, onDrill }: { data: SalesData; onDrill: (kind: string, label: string) => void }) {
  const t = data.totals;
  const q = data.quotes;
  const money = (v: string | null) => formatValue(v, "money");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sales value" value={<DrillValue text={money(t.value)} label="Sales" onOpen={t.count ? () => onDrill("sales", "Sales") : undefined} />} sub={`${t.count} sales`} />
        <Stat label="Average deal" value={money(t.average_deal)} />
        <Stat label="Discount given" value={t.discount_percent === null ? "—" : `${t.discount_percent}%`} sub="of list price" />
        <Stat label="Cancelled" value={<DrillValue text={String(t.cancelled)} label="Cancelled sales" onOpen={t.cancelled ? () => onDrill("sales_cancelled", "Cancelled sales") : undefined} />} sub={t.cancel_rate === null ? undefined : `${t.cancel_rate}% of sales`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Sales over time" hint={data.series_days_per_point > 1 ? "Value by week" : "Value by day"} className="lg:col-span-2">
          <Columns points={data.series.map((s) => ({ date: s.date, value: Number(s.value) }))} format={(n) => formatValue(n, "money")} label="Sales value over time" />
        </Card>
        <Card title="Collection" hint="Payments recorded against these sales">
          <dl className="grid grid-cols-1 gap-3">
            <Stat label="Collected" value={money(data.collection.paid)} sub={data.collection.collected_percent === null ? undefined : `${data.collection.collected_percent}% of sales value`} />
            <Stat label="Still to collect" value={<span className={Number(data.collection.outstanding) > 0 ? "text-[#B45309]" : ""}>{money(data.collection.outstanding)}</span>} />
          </dl>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Quote funnel" hint="Quotes they created, dated by when each step happened">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Created" value={q.created} />
            <Stat label="Sent" value={<DrillValue text={String(q.sent)} label="Quotes sent" onOpen={q.sent ? () => onDrill("quotes_sent", "Quotes sent") : undefined} />} sub={money(q.sent_value)} />
            <Stat label="Accepted" value={<DrillValue text={String(q.accepted)} label="Quotes accepted" onOpen={q.accepted ? () => onDrill("quotes_accepted", "Quotes accepted") : undefined} />} sub={money(q.accepted_value)} />
            <Stat label="Rejected" value={<DrillValue text={String(q.rejected)} label="Quotes rejected" onOpen={q.rejected ? () => onDrill("quotes_rejected", "Quotes rejected") : undefined} />} />
          </div>
          <p className="mt-4 text-sm text-[#3A3E4A]">
            Win rate <b className="font-semibold">{q.win_rate === null ? "—" : `${q.win_rate}%`}</b>
            {q.average_days_to_accept !== null ? <> · accepted after <b className="font-semibold">{q.average_days_to_accept} days</b> on average</> : null}
          </p>
          <p className="mt-2 text-xs text-[#6B7080]">{q.open.count} quotes are out with customers ({money(q.open.value)}){q.expired ? `, ${q.expired} have expired` : ""}.</p>
        </Card>
        <Card title="Top products" hint="By sales value">
          {data.top_products.length === 0 ? <Note>No products sold in this period.</Note> : (
            <BarRows items={data.top_products.map((p) => ({ label: p.name, value: Number(p.value), sub: `${p.quantity} sold` }))} format={(n) => formatValue(n, "money")} />
          )}
        </Card>
      </div>
    </div>
  );
}
