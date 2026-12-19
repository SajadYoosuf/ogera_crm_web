"use client";

/** Cards shared by the dashboard views. Each takes the summary and shows one part of it. */

import Link from "next/link";
import { useState } from "react";
import type { ContactKind, DashboardSummary, TeamRow } from "../api/dashboard";
import { agoText, shortDay } from "../format";
import { Card, Empty } from "./Card";
import { ChevronPipeline, DonutChart, SegmentedBar, TrendChart } from "@/components/ui/charts";
import { CHART } from "@/components/ui/charts/palette";
import { BarList, ColumnChart, SERIES_GREEN, SERIES_NAVY } from "./Charts";
import { RecentList } from "./Lists";

const KIND_LABELS: Record<ContactKind, string> = { consumer: "Consumers", partner: "Partners", dealer: "Dealers" };
const rangeText = (data: DashboardSummary) =>
  data.period.date_from === data.period.date_to ? shortDay(data.period.date_from) : `${shortDay(data.period.date_from)} – ${shortDay(data.period.date_to)}`;

export function TrendCard({ data }: { data: DashboardSummary }) {
  const weekly = data.leads.trend_days_per_point > 1;
  return (
    <Card title="Leads created and converted" hint={weekly ? "By week, starting on the date shown" : "By day"}>
      <TrendChart
        title="Leads created and converted"
        empty="No leads were created or converted in these dates."
        series={[{ key: "created", label: "Created", color: SERIES_GREEN }, { key: "converted", label: "Converted", color: SERIES_NAVY }]}
        points={data.leads.trend.map((p) => ({ label: shortDay(p.date), values: { created: p.created, converted: p.converted } }))}
      />
    </Card>
  );
}

export function StatusCard({ data, title = "Leads by status" }: { data: DashboardSummary; title?: string }) {
  return (
    <Card title={title} hint="All leads as they stand now" action={{ label: "Open leads", href: "/dashboard/leads" }}>
      <SegmentedBar
        empty="No leads yet."
        items={data.leads.by_status.map((s) => ({ key: s.slug, label: s.name, count: s.count }))}
        endIsWon={/won|convert/i.test(data.leads.by_status.at(-1)?.slug ?? "")}
      />
    </Card>
  );
}

export function SourcesCard({ data }: { data: DashboardSummary }) {
  const rows = data.leads.by_source;
  // The donut shows the four biggest sources and folds the rest into "Other"; the table below lists every source.
  const sorted = [...rows].sort((x, y) => y.count - x.count);
  const slices = sorted.slice(0, 4).map((r) => ({ key: String(r.source_id ?? r.name), label: r.name, value: r.count }));
  const rest = sorted.slice(4).reduce((sum, r) => sum + r.count, 0);
  if (rest > 0) slices.push({ key: "other", label: "Other sources", value: rest });
  // Same colours as the donut: the four biggest sources, then one for the rest.
  const dot = (index: number) => CHART.series[Math.min(index, 4) % CHART.series.length];
  return (
    <Card title="Lead sources" hint={`Leads created ${rangeText(data)}, and how many of them converted`}>
      {rows.length === 0 ? <Empty>No leads were created in these dates.</Empty> : (
        <div className="flex flex-col gap-5">
          <DonutChart title="Lead sources" centerLabel="leads" slices={slices} size={148} className="justify-center" legendClassName="hidden sm:block" />
          <table className="w-full table-fixed text-sm">
            <thead>
              <tr className="border-b border-navy-100 text-left text-[13px] text-navy-500">
                <th scope="col" className="w-[40%] pb-2 font-medium">Source</th>
                <th scope="col" className="w-[17%] pb-2 text-right font-medium">Leads</th>
                <th scope="col" className="w-[27%] pb-2 text-right font-medium">Converted</th>
                <th scope="col" className="w-[16%] pb-2 text-right font-medium">Rate</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s, index) => (
                <tr key={s.source_id ?? s.name} className="border-b border-navy-100 tabular-nums last:border-0">
                  <th scope="row" className="break-words py-2.5 pr-2 text-left font-medium text-navy-900">
                    <span aria-hidden="true" className="mr-2 inline-block size-2.5 rounded-[3px] sm:hidden" style={{ background: dot(index) }} />
                    {s.name}
                  </th>
                  <td className="py-2.5 text-right text-navy-700">{s.count}</td>
                  <td className="py-2.5 text-right text-navy-700">{s.converted}</td>
                  <td className="py-2.5 text-right font-medium text-navy-900">{Math.round((s.converted / s.count) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function ActivityCard({ data }: { data: DashboardSummary }) {
  return (
    <Card title="Activities by type" hint={`Logged ${rangeText(data)}`}>
      <BarList empty="No activities were logged in these dates." items={data.activity.by_type.map((t) => ({ key: t.type, label: t.label, count: t.count }))} />
    </Card>
  );
}

export function OutcomeCard({ data }: { data: DashboardSummary }) {
  const o = data.activity.by_outcome;
  return (
    <Card title="Activity outcomes" hint={`All activities logged ${rangeText(data)}`}>
      <BarList
        empty="No activities were logged in these dates."
        items={[
          { key: "done", label: "Done", count: o.done },
          { key: "not_now", label: "Not now", count: o.not_now },
          { key: "no_answer", label: "No answer", count: o.no_answer },
          { key: "none", label: "No outcome given", count: o.none },
        ]}
      />
    </Card>
  );
}

export function CallsByDayCard({ data }: { data: DashboardSummary }) {
  return (
    <Card title="Calls logged" hint={data.leads.trend_days_per_point > 1 ? "By week" : "By day"}>
      <ColumnChart
        title="Calls logged"
        empty="No calls were logged in these dates."
        series={[{ key: "calls", label: "Calls", color: SERIES_GREEN }]}
        points={data.activity.by_day.map((p) => ({ label: shortDay(p.date), values: { calls: p.calls } }))}
      />
    </Card>
  );
}

export function PipelineCard({ data, title }: { data: DashboardSummary; title: string }) {
  const pipelines = data.contacts.pipelines;
  const [kind, setKind] = useState<ContactKind>(() => pipelines.find((p) => p.total > 0)?.type ?? "consumer");
  const current = pipelines.find((p) => p.type === kind) ?? pipelines[0];
  return (
    <Card title={title} hint="Where each contact is now" action={{ label: "Open deals", href: "/dashboard/pipeline" }}>
      <div role="group" aria-label="Contact type" className="mb-3 grid grid-cols-3 gap-1.5">
        {pipelines.map((p) => (
          <button
            key={p.type}
            type="button"
            aria-pressed={p.type === current.type}
            onClick={() => setKind(p.type)}
            aria-label={`${KIND_LABELS[p.type]} (${p.total})`}
            className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-control border px-1 !text-[12px] !font-medium leading-tight tabular-nums transition-colors sm:h-9 sm:min-h-0 sm:flex-row sm:gap-1 sm:!text-[13px] ${p.type === current.type ? "border-brand-600 bg-brand-50 text-brand-800" : "border-navy-200 bg-white text-navy-600 hover:bg-navy-50"}`}
          >
            <span>{KIND_LABELS[p.type]}</span>
            <span>({p.total.toLocaleString()})</span>
          </button>
        ))}
      </div>
      <ChevronPipeline
        empty={`No ${KIND_LABELS[current.type].toLowerCase()} yet.`}
        items={current.stages.map((s) => ({ key: String(s.id), label: s.name, count: s.count }))}
      />
      {current.no_stage > 0 && <p className="mt-3 text-[13px] text-navy-500">{current.no_stage} {current.no_stage === 1 ? "has" : "have"} no stage yet.</p>}
      {current.unassigned !== null && current.unassigned > 0 && (
        <p className="mt-3 text-[13px] font-medium text-warning-600">{current.unassigned} not assigned to anyone</p>
      )}
    </Card>
  );
}

export function LossReasonsCard({ data }: { data: DashboardSummary }) {
  return (
    <Card title="Lost or inactive contacts" hint={`By reason, moved ${rangeText(data)}`}>
      <BarList empty="No contacts were lost in these dates." items={data.contacts.loss_reasons.map((r) => ({ key: r.reason, label: r.label, count: r.count }))} />
    </Card>
  );
}

export function WhatsAppCard({ data }: { data: DashboardSummary }) {
  if (!data.whatsapp) return null;
  const { unread_conversations: unread, unread_items: items, sent_in_period: sent } = data.whatsapp;
  return (
    <Card title="WhatsApp" hint={`${unread} unread conversation${unread === 1 ? "" : "s"} · ${sent} sent ${rangeText(data)}`} action={{ label: "Open inbox", href: "/dashboard/whatsapp-inbox" }}>
      {items.length === 0 ? <Empty>No unread messages.</Empty> : (
        <ul aria-label="Unread conversations">
          {items.map((c) => (
            <li key={c.lead_id} className="border-t border-navy-100 first:border-t-0">
              <Link href={`/dashboard/whatsapp-inbox?lead=${c.lead_id}`} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm hover:text-brand-700">
                <span className="truncate font-medium text-navy-900">{c.name}</span>
                <span className="shrink-0 text-[13px] text-navy-500">{c.unread} unread · {agoText(c.last_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const SETUP_STATUS: Record<string, string> = { connected: "Connected", disconnected: "Not connected", not_configured: "Not set up" };

export function WhatsAppSetupCard({ data }: { data: DashboardSummary }) {
  if (!data.whatsapp_setup) return null;
  const { status, templates } = data.whatsapp_setup;
  const entries = Object.entries(templates);
  const sentence = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replaceAll("_", " ");
  return (
    <Card title="WhatsApp setup" hint="Visible to admins" action={{ label: "Open settings", href: "/dashboard/settings" }}>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-navy-500">Connection</dt>
          <dd className={`font-semibold ${status === "connected" ? "text-success-600" : "text-warning-600"}`}>{SETUP_STATUS[status] ?? sentence(status)}</dd>
        </div>
        {entries.length === 0 ? (
          <div className="flex justify-between gap-3"><dt className="text-navy-500">Message templates</dt><dd className="font-medium text-navy-900">None</dd></div>
        ) : entries.map(([key, count]) => (
          <div key={key} className="flex justify-between gap-3"><dt className="text-navy-500">Templates: {sentence(key)}</dt><dd className="font-medium text-navy-900">{count}</dd></div>
        ))}
      </dl>
    </Card>
  );
}

export function RecentCard({ data, title = "Recent updates" }: { data: DashboardSummary; title?: string }) {
  return <Card title={title}><RecentList items={data.recent} /></Card>;
}

const TEAM_COLUMNS: { key: keyof TeamRow; label: string }[] = [
  { key: "open_leads", label: "Open leads" },
  { key: "calls", label: "Calls" },
  { key: "activities", label: "Activities" },
  { key: "followups_completed", label: "Follow-ups done" },
  { key: "overdue", label: "Overdue" },
  { key: "converted", label: "Converted" },
];

/** One group of staff: a table on wide screens, cards on phones, so nothing scrolls sideways. */
function TeamGroup({ title, rows, onPick }: { title: string; rows: TeamRow[]; onPick: (employeeId: number) => void }) {
  const nameButton = (member: TeamRow) => (
    <button type="button" onClick={() => onPick(member.employee_id)} className="min-h-11 text-left !font-medium text-navy-900 hover:text-brand-700 hover:underline lg:min-h-0" aria-label={`Show only ${member.name}`}>
      {member.name}
    </button>
  );
  const value = (member: TeamRow, key: keyof TeamRow) => (
    <span className={key === "overdue" && member.overdue > 0 ? "font-semibold text-danger-600" : ""}>{member[key]}</span>
  );
  return (
    <Card title={title} hint="Open leads and overdue are as of now; the rest cover the chosen dates">
      <table className="hidden w-full text-sm lg:table">
        <thead>
          <tr className="text-[13px] text-navy-500">
            <th scope="col" className="pb-2 text-left font-medium">Employee</th>
            {TEAM_COLUMNS.map((c) => <th key={c.key} scope="col" className="pb-2 text-right font-medium">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((member) => (
            <tr key={member.employee_id} className="border-t border-navy-100 tabular-nums">
              <th scope="row" className="py-2 text-left font-normal">{nameButton(member)}</th>
              {TEAM_COLUMNS.map((c) => <td key={c.key} className="py-2 text-right">{value(member, c.key)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="space-y-2 lg:hidden">
        {rows.map((member) => (
          <li key={member.employee_id} className="rounded-control border border-navy-100 p-3">
            <p className="text-sm">{nameButton(member)} <span className="text-[13px] text-navy-500">{member.role_name}</span></p>
            <dl className="mt-1 grid grid-cols-3 gap-2 text-[13px]">
              {TEAM_COLUMNS.map((c) => (
                <div key={c.key}><dt className="text-navy-500">{c.label}</dt><dd className="text-sm font-medium tabular-nums text-navy-900">{value(member, c.key)}</dd></div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function TeamSection({ team, onPick }: { team: TeamRow[]; onPick: (employeeId: number) => void }) {
  if (team.length === 0) return <Card title="Team"><Empty>No staff accounts yet.</Empty></Card>;
  const groups = [
    { title: "Telecallers", rows: team.filter((m) => m.role === "tele_caller") },
    { title: "Sales executives", rows: team.filter((m) => m.role === "sales_executive") },
    { title: "Other staff", rows: team.filter((m) => m.role !== "tele_caller" && m.role !== "sales_executive") },
  ].filter((g) => g.rows.length > 0);
  return <>{groups.map((g) => <TeamGroup key={g.title} title={g.title} rows={g.rows} onPick={onPick} />)}</>;
}
