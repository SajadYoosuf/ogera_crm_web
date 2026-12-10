"use client";

import { Card, DrillValue, Stat } from "../components/ui";
import { BarRows, Columns, Heatmap } from "../components/charts";
import type { ActivityData } from "../types";

const hour = (h: number | null) => (h === null ? "—" : `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`);
const OUTCOME = { done: "Done", not_now: "Not now", no_answer: "No answer", none: "No outcome noted" } as const;

export default function ActivityTab({ data, onDrill }: { data: ActivityData; onDrill: (kind: string, label: string) => void }) {
  const f = data.followups;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Activities" value={<DrillValue text={String(data.total)} label="Activities" onOpen={() => onDrill("activities", "Activities")} />} sub={`${data.on.leads} on leads, ${data.on.contacts} on contacts`} />
        <Stat label="Active days" value={`${data.consistency.active_days} of ${data.consistency.days_in_range}`} sub={data.consistency.percent === null ? undefined : `${data.consistency.percent}% of days with activity`} />
        <Stat label="Per active day" value={data.consistency.average_per_active_day ?? "—"} sub="average activities" />
        <Stat label="Call connect rate" value={data.calls.connect_rate === null ? "—" : `${data.calls.connect_rate}%`} sub={`${data.calls.answered} answered of ${data.calls.with_outcome} with an outcome`} />
      </div>

      <Card title="Working rhythm" hint={`Busiest ${data.rhythm.busiest_weekday ?? "—"}, around ${hour(data.rhythm.busiest_hour)}. Weekday by hour, local time.`}>
        <Heatmap weekdays={data.rhythm.weekdays} grid={data.rhythm.grid} label="Activities by weekday and hour of day" />
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Activity per day" hint={data.trend_days_per_point > 1 ? "By week" : "Each bar is a day"} className="lg:col-span-2">
          <Columns points={data.by_day.map((d) => ({ date: d.date, value: d.total }))} label="Activities per day" />
        </Card>
        <Card title="What they log" hint="By type">
          <BarRows items={data.by_type.map((t) => ({ label: t.label, value: t.count }))} />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Follow-up discipline" hint="Do they do what they promised, when they promised it?">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Completed" value={<DrillValue text={String(f.completed)} label="Follow-ups completed" onOpen={() => onDrill("followups_completed", "Follow-ups completed")} />} />
            <Stat label="On time" value={f.on_time_rate === null ? "—" : `${f.on_time_rate}%`} sub={`${f.on_time} on time, ${f.late} late`} />
            <Stat label="Average lateness" value={f.average_hours_late === null ? "—" : `${f.average_hours_late} h`} sub="when late" />
            <Stat label="Pending now" value={<DrillValue text={String(f.pending_now)} label="Pending follow-ups" onOpen={() => onDrill("followups_pending", "Pending follow-ups")} />} />
            <Stat label="Overdue now" value={<span className={f.overdue_now ? "text-[#B42323]" : ""}><DrillValue text={String(f.overdue_now)} label="Overdue follow-ups" onOpen={() => onDrill("followups_overdue", "Overdue follow-ups")} /></span>} />
            <Stat label="Rescheduled" value={f.reschedules} sub="pushed to a later date" />
          </dl>
        </Card>
        <Card title="How logged activities ended" hint="The outcome noted on each activity">
          <BarRows items={(Object.keys(OUTCOME) as (keyof typeof OUTCOME)[]).map((k) => ({ label: OUTCOME[k], value: data.by_outcome[k] }))} color="#3E9A6F" />
        </Card>
      </div>
    </div>
  );
}
