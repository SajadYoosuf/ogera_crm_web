"use client";

/** Lead source summary: hero band, the best channels, and each source's share of the leads. */

import { rupees } from "../../sales/format";
import ReportHero from "../../components/ReportHero";
import { rate, waitLabel } from "../format";
import type { SourceRow, SourceSummary } from "../types";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";
const n = (value: number | undefined) => (value ?? 0).toLocaleString("en-IN");

export function SourceHero({ summary, loading }: { summary: SourceSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="Which channels bring leads, and which of them turn into customers and money."
      label="Leads"
      value={n(s?.total)}
      sub={`from ${n(s?.sources_with_leads)} sources in this period`}
      loading={loading && !s}
      facts={[
        { label: "Conversion rate", value: rate(s?.conversion_rate) },
        { label: "Contact rate", value: rate(s?.contact_rate) },
        { label: "Avg first reply", value: waitLabel(s?.avg_first_reply_minutes) },
      ]}
      stats={[
        { label: "Contacted", value: n(s?.contacted_leads), sub: `${rate(s?.contact_rate)} reached`, dot: "#EAB308" },
        { label: "Converted", value: n(s?.converted_leads), sub: `${rate(s?.conversion_rate)} conversion`, dot: "#2DD4BF" },
        { label: "Lost", value: n(s?.lost_leads), sub: `${n(s?.open_leads)} still open`, dot: "#9AA0AC" },
        { label: "Sales value", value: rupees(s?.sales_value), sub: `${n(s?.sales_count)} sales from these leads`, dot: "#4ADE80" },
      ]}
    />
  );
}

export default function SourceInsights({ summary, rows, loading }: { summary: SourceSummary | null; rows: SourceRow[]; loading: boolean }) {
  const skeleton = loading && !summary;
  const volume = summary?.top_by_volume ?? null;
  const best = summary?.top_by_conversion ?? null;
  const shares = rows.filter((r) => r.leads > 0).slice(0, 7);

  return (
    <section aria-label="Highlights" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
        <div className={`${PANEL} relative overflow-hidden`}>
          <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#E7F5EE]" aria-hidden="true" />
          <h2 className={`${H2} relative`}>Most leads</h2>
          <p className="relative mt-0.5 text-xs text-[#6B7080]">The biggest channel</p>
          {skeleton ? <div className="mt-4 h-12 animate-pulse rounded-xl bg-[#F0F0F3]" /> : volume ? (
            <p className="relative mt-4 truncate text-[20px] font-semibold text-[#1A1C21]">{volume.name}
              <span className="ml-2 font-['Sora',system-ui,sans-serif] text-[26px] font-bold tabular-nums text-[#0B3D2E]">{n(volume.leads)}</span>
              <span className="ml-1 text-xs font-normal text-[#6B7080]">leads</span>
            </p>
          ) : <p className="relative mt-4 text-sm text-[#6B7080]">No leads in this period.</p>}
        </div>
        <div className={`${PANEL} relative overflow-hidden`}>
          <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#DDF3EA]" aria-hidden="true" />
          <h2 className={`${H2} relative`}>Best conversion</h2>
          <p className="relative mt-0.5 text-xs text-[#6B7080]">The channel whose leads convert most</p>
          {skeleton ? <div className="mt-4 h-12 animate-pulse rounded-xl bg-[#F0F0F3]" /> : best ? (
            <p className="relative mt-4 truncate text-[20px] font-semibold text-[#1A1C21]">{best.name}
              <span className="ml-2 font-['Sora',system-ui,sans-serif] text-[26px] font-bold tabular-nums text-[#0E7A4F]">{best.conversion_rate}%</span>
              <span className="ml-1 text-xs font-normal text-[#6B7080]">of {best.leads}</span>
            </p>
          ) : <p className="relative mt-4 text-sm text-[#6B7080]">No conversions in this period yet.</p>}
        </div>
      </div>

      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className={H2}>Where the leads came from</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">Share of all leads, with the converted part in green</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-8 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : shares.length === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No leads in this period.</p>
        ) : (
          <ul className="mt-5 space-y-3.5">
            {shares.map((r) => (
              <li key={r.source_id ?? "none"} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate font-medium text-[#1A1C21]">{r.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-[#6B7080]">
                    <span className="font-semibold text-[#1A1C21]">{r.leads}</span> leads · {rate(r.share)} · <span className="font-semibold text-[#0E7A4F]">{r.converted_leads} converted</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EEF3F0]" role="img" aria-label={`${r.name}: ${r.share ?? 0}% of leads`}>
                  <div className="relative h-full rounded-full bg-[#9ED8B8]" style={{ width: `${Math.max(r.share ?? 0, 2)}%` }}>
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#0E7A4F]" style={{ width: `${r.conversion_rate ?? 0}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
