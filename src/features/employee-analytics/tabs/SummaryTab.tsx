"use client";

import Link from "next/link";
import { formatValue } from "../kpi";
import { Meter } from "../components/charts";
import { Card, Delta, DrillValue, FlagPill, Note, Stat } from "../components/ui";
import type { SummaryData, TargetProgress } from "../types";

type Group = { title: string; rows: { key: string; drill?: string }[] };

/** The scorecard: what a manager reads first. Every row can open the records behind it. */
const GROUPS: Group[] = [
  { title: "Sales", rows: [{ key: "sales_value", drill: "sales" }, { key: "sales_count", drill: "sales" }, { key: "avg_deal" }] },
  { title: "Leads", rows: [
    { key: "leads_assigned", drill: "leads_assigned" }, { key: "leads_contacted", drill: "leads_contacted" }, { key: "contact_rate" },
    { key: "leads_converted", drill: "leads_converted" }, { key: "conversion_rate" }, { key: "median_response_min" },
  ] },
  { title: "Activity", rows: [{ key: "activities", drill: "activities" }, { key: "calls", drill: "calls" }, { key: "connect_rate" }] },
  { title: "Follow-ups", rows: [{ key: "followups_completed", drill: "followups_completed" }, { key: "on_time_rate" }, { key: "overdue", drill: "followups_overdue" }] },
  { title: "Quotes", rows: [{ key: "quotes_sent", drill: "quotes_sent" }, { key: "quote_win_rate" }] },
];

const PACE = { done: ["Target met", "#EAF8EF", "#17703F"], ahead: ["Ahead of pace", "#EAF8EF", "#17703F"], on_track: ["On pace", "#EEF4FF", "#1D5BBF"], behind: ["Behind pace", "#FFF3E0", "#9A5B00"] } as const;
const label = (key: string) => key === "leads_converted" ? "Conversions" : key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function TargetRow({ t }: { t: TargetProgress }) {
  const money = t.metric === "sales_value";
  const [text, bg, fg] = PACE[t.pace];
  return (
    <li className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[13px] font-medium text-[#3A3E4A]">{label(t.metric)}</span>
        <span className="text-[13px] tabular-nums text-[#1A1C21]">
          <b className="font-semibold">{formatValue(t.achieved, money ? "money" : "count")}</b>
          <span className="text-[#8A8F9C]"> of {formatValue(t.target, money ? "money" : "count")}</span>
        </span>
      </div>
      <div className="mt-2"><Meter percent={t.percent} expected={t.expected_percent} tone={t.pace} /></div>
      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#6B7080]">
        <span className="rounded-full px-2 py-0.5 font-semibold" style={{ background: bg, color: fg }}>{text}</span>
        <span>{t.percent ?? 0}% done, {Math.round(t.expected_percent)}% of the month gone</span>
        {t.projected !== null ? <span>Heading for {formatValue(t.projected, money ? "money" : "count")}</span> : null}
      </p>
    </li>
  );
}

export default function SummaryTab({ data, head, onDrill }: { data: SummaryData; head: boolean; onDrill: (kind: string, label: string) => void }) {
  const team = data.team;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Open leads" value={data.live.open_leads} sub={`${data.live.uncontacted_leads} never contacted`} />
        <Stat label="Pending follow-ups" value={data.live.pending_followups} sub="open right now" />
        <Stat label="Overdue follow-ups" value={<span className={data.live.overdue_followups ? "text-[#B42323]" : ""}>{data.live.overdue_followups}</span>} sub={data.live.overdue_followups ? "past their due time" : "all on time"} />
        <Stat label="Sales rank" value={team?.sales_rank ? `#${team.sales_rank}` : "—"} sub={team ? `of ${team.size} on the team` : "visible to managers"} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card title="Scorecard" hint="This period against the one before it. Tap a number to see the records." className="xl:col-span-2">
          <div className="hidden md:block">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="border-b border-[#E6EBE8] text-left text-xs text-[#6B7080]">
                  <th scope="col" className="w-[34%] pb-2 font-medium">Metric</th>
                  <th scope="col" className="pb-2 text-right font-medium">This period</th>
                  <th scope="col" className="pb-2 text-right font-medium">Before</th>
                  <th scope="col" className="pb-2 text-right font-medium">Change</th>
                  {head ? <th scope="col" className="pb-2 text-right font-medium">Team average</th> : null}
                </tr>
              </thead>
              {GROUPS.map((g) => (
                <tbody key={g.title}>
                  <tr><th scope="rowgroup" colSpan={head ? 5 : 4} className="pb-1 pt-4 text-left font-['Sora',system-ui,sans-serif] text-[12.5px] font-semibold text-[#0E4D3A]">{g.title}</th></tr>
                  {g.rows.map(({ key, drill }) => {
                    const m = data.kpis[key];
                    if (!m) return null;
                    const avg = team?.average[key];
                    return (
                      <tr key={key} className="border-t border-[#EEF1EF]">
                        <th scope="row" className="py-2.5 pr-2 text-left font-normal text-[#3A3E4A]">{m.label}</th>
                        <td className="py-2.5 text-right tabular-nums text-[#1A1C21]"><DrillValue text={formatValue(m.value, m.kind)} label={m.label} onOpen={drill ? () => onDrill(drill, m.label) : undefined} /></td>
                        <td className="py-2.5 text-right tabular-nums text-[#6B7080]">{formatValue(m.previous, m.kind)}</td>
                        <td className="py-2.5 text-right"><Delta cell={m} kind={m.kind} better={m.better} /></td>
                        {head ? <td className="py-2.5 text-right tabular-nums text-[#6B7080]">{formatValue(avg ?? null, m.kind)}</td> : null}
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          </div>

          <div className="space-y-5 md:hidden">
            {GROUPS.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h3 className="font-['Sora',system-ui,sans-serif] text-[12.5px] font-semibold text-[#0E4D3A]">{g.title}</h3>
                <ul className="mt-1 divide-y divide-[#EEF1EF]">
                  {g.rows.map(({ key, drill }) => {
                    const m = data.kpis[key];
                    if (!m) return null;
                    return (
                      <li key={key} className="flex min-w-0 items-center justify-between gap-3 py-2.5">
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] text-[#3A3E4A]">{m.label}</span>
                          <span className="block truncate text-[11.5px] text-[#8A8F9C]">Before {formatValue(m.previous, m.kind)}{head && team?.average[key] != null ? ` · team ${formatValue(team.average[key], m.kind)}` : ""}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1 text-sm tabular-nums">
                          <DrillValue text={formatValue(m.value, m.kind)} label={m.label} onOpen={drill ? () => onDrill(drill, m.label) : undefined} />
                          <Delta cell={m} kind={m.kind} better={m.better} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <Card title="This month's targets" hint={new Date(`${data.targets.month}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}>
            {data.targets.items.length === 0 ? (
              <Note>No targets set this month.{head ? <> <Link href="/dashboard/employee-analytics/targets" className="font-semibold text-[#0E7A4F] underline">Set targets</Link></> : null}</Note>
            ) : <ul className="space-y-5">{data.targets.items.map((t) => <TargetRow key={t.metric} t={t} />)}</ul>}
          </Card>
          <Card title="What stands out" hint="Flags are rules, not scores. Each says what it saw.">
            {data.flags.length === 0 ? <Note>Nothing unusual in this period.</Note> : (
              <ul className="space-y-3">
                {data.flags.map((f) => (
                  <li key={f.code} className="min-w-0"><FlagPill flag={f} /><p className="mt-1 pl-1 text-xs text-[#6B7080]">{f.detail}</p></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
