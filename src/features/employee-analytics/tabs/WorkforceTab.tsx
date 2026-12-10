"use client";

import { formatValue } from "../kpi";
import { BarRows } from "../components/charts";
import { Card, Note, Stat } from "../components/ui";
import { formatDay } from "@/features/reports/format";
import type { WorkforceData } from "../types";

export default function WorkforceTab({ data }: { data: WorkforceData }) {
  const a = data.attendance;
  const t = data.tickets;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Days present" value={`${a.days_present} of ${a.days_elapsed}`} sub={a.present_percent === null ? undefined : `${a.present_percent}% of days`} />
        <Stat label="Usual check-in" value={a.average_check_in ?? "—"} sub="local time" />
        <Stat label="Hours per day" value={a.average_hours ?? "—"} sub={a.open_sessions ? `${a.open_sessions} not checked out` : "from check-out"} />
        <Stat label="Field visits" value={data.field.visits} sub={`${data.field.days_tracked} days with location pings`} />
      </div>

      <Card title="Attendance" hint="Most recent days with a check-in">
        {a.days.length === 0 ? <Note>No check-ins in this period.</Note> : (
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {[...a.days].reverse().map((d) => (
              <li key={d.date} className="flex items-center justify-between gap-3 border-b border-[#EEF1EF] py-2 text-sm">
                <span className="text-[#3A3E4A]">{formatDay(d.date)}</span>
                <span className="tabular-nums text-[#1A1C21]">{d.check_in}<span className="text-[#8A8F9C]"> · {d.open ? "still out" : d.hours === null ? "—" : `${d.hours} h`}</span></span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Expenses" hint={`${data.expenses.claims} claims in this period`}>
          {data.expenses.claims === 0 ? <Note>No expense claims in this period.</Note> : (
            <>
              <ul className="mb-4 grid grid-cols-3 gap-3">
                {data.expenses.by_status.map((s) => <li key={s.status}><Stat label={s.status.charAt(0).toUpperCase() + s.status.slice(1)} value={s.count} sub={formatValue(s.amount, "money")} /></li>)}
              </ul>
              <BarRows items={data.expenses.approved_by_category.map((c) => ({ label: c.category, value: Number(c.amount) }))} format={(n) => formatValue(n, "money")} color="#B45309" />
            </>
          )}
        </Card>
        <Card title="Support tickets" hint="Tickets assigned to them">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Assigned" value={t.assigned_in_range} sub="in this period" />
            <Stat label="Resolved" value={t.resolved_in_range} sub={t.average_hours_to_resolve === null ? undefined : `${t.average_hours_to_resolve} h on average`} />
            <Stat label="Open now" value={t.open_now} />
            <Stat label="SLA breached" value={<span className={t.sla_breached ? "text-[#B42323]" : ""}>{t.sla_breached}</span>} />
          </div>
        </Card>
      </div>
    </div>
  );
}
