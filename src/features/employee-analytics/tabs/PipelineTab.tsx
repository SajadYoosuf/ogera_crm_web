"use client";

import { Card, DrillValue, Note, Stat } from "../components/ui";
import { BarRows } from "../components/charts";
import { formatMinutes } from "../kpi";
import type { PipelineData } from "../types";

export default function PipelineTab({ data, onDrill }: { data: PipelineData; onDrill: (kind: string, label: string) => void }) {
  const r = data.response;
  const o = data.open_leads;
  const top = Math.max(1, data.funnel[0]?.count ?? 1);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="First response (median)" value={r.median_minutes === null ? "—" : formatMinutes(r.median_minutes)} sub={`${r.responded} leads answered`} />
        <Stat label="Waiting for a first contact" value={<span className={r.waiting ? "text-[#B42323]" : ""}><DrillValue text={String(r.waiting)} label="Leads never contacted" onOpen={r.waiting ? () => onDrill("leads_waiting", "Leads never contacted") : undefined} /></span>} sub="leads from this period" />
        <Stat label="Days to convert" value={data.cycle.median_days === null ? "—" : `${data.cycle.median_days}`} sub={`median, ${data.cycle.converted} converted`} />
        <Stat label="Lost or junk" value={data.lost_leads} sub="leads from this period" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Lead funnel" hint="Leads created in this period and assigned to them">
          <ul className="space-y-3">
            {data.funnel.map((f, i) => (
              <li key={f.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="text-[#3A3E4A]">{f.label}</span>
                  <span className="font-semibold tabular-nums">
                    <DrillValue text={String(f.count)} label={f.label} onOpen={f.count ? () => onDrill(`leads_${f.key}`, `Leads ${f.key}`) : undefined} />
                    {i > 0 && data.funnel[i - 1].count ? <span className="ml-2 font-normal text-[#8A8F9C]">{Math.round((f.count * 100) / data.funnel[i - 1].count)}% of the step before</span> : null}
                  </span>
                </div>
                <div className="mt-1 h-3 rounded-full bg-[#F0F3F1]"><div className="h-3 rounded-full bg-[#0E7A4F]" style={{ width: `${f.count ? Math.max(3, (f.count * 100) / top) : 0}%`, opacity: 1 - i * 0.22 }} /></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="How fast they respond" hint="Time from a lead arriving to its first logged activity">
          <BarRows items={r.distribution.map((d) => ({ label: d.label, value: d.count }))} color="#3E9A6F" />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Open leads right now" hint={`${o.total} open. Stalled means no activity for ${o.quiet_days} days.`} className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Never contacted" value={<DrillValue text={String(o.never_contacted)} label="Open leads" onOpen={o.total ? () => onDrill("leads_open", "Open leads") : undefined} />} />
            <Stat label="Stalled" value={<span className={o.stalled ? "text-[#B45309]" : ""}>{o.stalled}</span>} sub="need a nudge" />
          </div>
          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div><h3 className="mb-3 text-[13px] font-semibold text-[#3A3E4A]">By age</h3><BarRows items={o.by_age.map((a) => ({ label: a.label, value: a.count }))} color="#E59A1A" /></div>
            <div><h3 className="mb-3 text-[13px] font-semibold text-[#3A3E4A]">By status</h3><BarRows items={o.by_status.map((s) => ({ label: s.label, value: s.count }))} /></div>
          </div>
        </Card>
        <Card title="Lead sources" hint="Where their leads come from, and which convert">
          {data.sources.length === 0 ? <Note>No leads in this period.</Note> : (
            <ul className="divide-y divide-[#EEF1EF]">
              {data.sources.map((s) => (
                <li key={`${s.source_id}`} className="flex min-w-0 items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-[#3A3E4A]">{s.name}</span>
                  <span className="shrink-0 tabular-nums text-[#1A1C21]"><b className="font-semibold">{s.converted}</b><span className="text-[#8A8F9C]"> of {s.leads}</span>{s.conversion_rate !== null ? <span className="ml-1.5 text-[#6B7080]">{s.conversion_rate}%</span> : null}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Contacts after conversion" hint={`${data.contacts.total} contacts assigned. ${data.contacts.stage_moves} stage moves made in this period.`}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-[13px] font-semibold text-[#3A3E4A]">Where their contacts are now</h3>
            <BarRows items={data.contacts.by_stage.map((s) => ({ label: s.type ? `${s.stage} (${s.type})` : s.stage, value: s.count }))} />
            {data.contacts.stuck ? <p className="mt-3 rounded-xl bg-[#FFF3E0] px-3 py-2 text-xs text-[#9A5B00]">{data.contacts.stuck} contacts have sat in the same stage for {data.contacts.stuck_days} days or more.</p> : null}
          </div>
          <div>
            <h3 className="mb-3 text-[13px] font-semibold text-[#3A3E4A]">Why they lose deals</h3>
            <BarRows items={data.contacts.loss_reasons.map((l) => ({ label: l.label, value: l.count }))} color="#B42323" />
          </div>
        </div>
      </Card>
    </div>
  );
}
