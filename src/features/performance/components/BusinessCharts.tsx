"use client";

/**
 * Business tab charts: lead funnel, source breakdown, activity trend (column chart) and contact pipelines.
 * Trend uses the existing ColumnChart rather than adding a Chart.js dependency.
 */

import { ColumnChart, type Series } from "@/features/dashboard/components/Charts";
import { shortDay } from "@/features/dashboard/format";
import type { PerformanceData } from "../api/types";

type BusinessData = PerformanceData["business"];

// ── Funnel ──────────────────────────────────────────────────────────────────

const FUNNEL_COLORS = ["#5BB894", "#2DA87A", "#1A8D64", "#117250", "#0E4D3A"];

export function FunnelChart({ funnel }: { funnel: BusinessData["funnel"] }) {
  if (funnel.length === 0) {
    return <p className="py-4 text-sm text-[#8A8F9C]">No lead data for this period.</p>;
  }
  const max = Math.max(1, ...funnel.map((s) => s.count));
  return (
    <ul className="space-y-1.5" aria-label="Lead funnel">
      {funnel.map((stage, i) => {
        const widthPct = Math.round((stage.count / max) * 100);
        return (
          <li key={stage.slug} className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-right text-[11.5px] font-semibold text-[#4B5060]">
              {stage.name}
            </span>
            <div className="flex flex-1 items-center gap-2">
              <div
                className="flex h-8 min-w-[48px] items-center rounded-[4px] px-3"
                style={{
                  width: `${widthPct}%`,
                  background: FUNNEL_COLORS[Math.min(i, FUNNEL_COLORS.length - 1)],
                }}
                aria-hidden="true"
              >
                <span className="font-['Sora',system-ui,sans-serif] text-[14px] font-bold text-white">
                  {stage.count}
                </span>
              </div>
              <span className="shrink-0 text-[10.5px] text-[#9AA0AC]">{widthPct}%</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ── Source bars ──────────────────────────────────────────────────────────────

export function SourceBars({ sources }: { sources: BusinessData["sources"] }) {
  if (sources.length === 0) {
    return <p className="py-4 text-sm text-[#8A8F9C]">No lead source data for this period.</p>;
  }
  const maxTotal = Math.max(1, ...sources.map((s) => s.count));
  return (
    <div>
      <div className="mb-3 flex gap-3.5">
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#8A8F9C]">
          <span className="inline-block h-[5px] w-2.5 rounded-[2px] opacity-30" style={{ background: "#1565D8" }} />
          Volume
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-[#8A8F9C]">
          <span className="inline-block h-[5px] w-2.5 rounded-[2px]" style={{ background: "#0E7A4F" }} />
          Converted
        </div>
      </div>
      <ul className="space-y-2.5" aria-label="Lead source breakdown">
        {sources.map((s) => {
          const volPct = (s.count / maxTotal) * 100;
          const convPct = (s.converted / maxTotal) * 100;
          const rate = s.count > 0 ? Math.round((s.converted / s.count) * 100) : 0;
          return (
            <li key={s.source_id ?? s.name} className="flex items-center gap-2.5">
              <span className="w-20 shrink-0 overflow-hidden text-ellipsis whitespace-nowrap text-[11.5px] font-semibold text-[#4B5060]">
                {s.name}
              </span>
              <div className="relative h-[7px] flex-1 overflow-hidden rounded-full bg-[#F0F0F3]" aria-hidden="true">
                <div
                  className="absolute left-0 top-0 h-full rounded-full"
                  style={{ width: `${volPct}%`, background: "#1565D8", opacity: 0.25 }}
                />
                <div
                  className="absolute left-0 top-0 h-full rounded-full"
                  style={{ width: `${convPct}%`, background: "#0E7A4F" }}
                />
              </div>
              <span className="shrink-0 text-[11px] font-semibold text-[#4B5060]">
                {s.converted}/{s.count} · {rate}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Activity trend ───────────────────────────────────────────────────────────

const TREND_SERIES: Series[] = [
  { key: "total", label: "Activities", color: "#B45309" },
  { key: "calls", label: "Calls", color: "#1565D8" },
];

export function TrendChart({ trend, daysPerPoint }: { trend: BusinessData["trend"]; daysPerPoint: number }) {
  const weekly = daysPerPoint > 1;
  const points = trend.map((d) => ({
    label: shortDay(d.date),
    values: { total: d.total, calls: d.calls },
  }));
  return (
    <div style={{ height: 160 }}>
      <ColumnChart
        title="Activity trend"
        series={TREND_SERIES}
        points={points}
        empty={weekly ? "No activity in these weeks." : "No activity in these days."}
      />
    </div>
  );
}

// ── Contact pipelines ────────────────────────────────────────────────────────

type PipelineItem = BusinessData["pipelines"][number];

function pipelineTypeLabel(type: string): string {
  const LABELS: Record<string, string> = { consumer: "Consumer", partner: "Partner", dealer: "Dealer" };
  return LABELS[type] ?? type;
}

// Stage colors ordered lightest → darkest per pipeline type.
const TYPE_PALETTES: Record<string, string[]> = {
  consumer: ["#C7E5DA", "#5BB894", "#2DA87A", "#117250", "#0E4D3A"],
  partner: ["#DDD5FF", "#A692F5", "#7B65E8", "#4B2FC0", "#2D1B8C"],
  dealer: ["#FFE2B5", "#F5C06A", "#D97706", "#92400E", "#5C2800"],
};

function stageColorAt(type: string, index: number): string {
  const palette = TYPE_PALETTES[type] ?? TYPE_PALETTES.consumer;
  return palette[index % palette.length];
}

function PipelineRow({ pipeline: p }: { pipeline: PipelineItem }) {
  return (
    <li>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11.5px] font-semibold text-[#4B5060]">{pipelineTypeLabel(p.type)}</span>
        <span className="font-['Sora',system-ui,sans-serif] text-[11.5px] font-bold text-[#0E4D3A]">{p.total}</span>
      </div>
      <div className="flex h-[9px] overflow-hidden rounded-full gap-px bg-[#F0F0F3]" aria-hidden="true">
        {p.stages.map((s, i) => (
          <div
            key={s.id}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ flex: s.count, background: stageColorAt(p.type, i) }}
            title={`${s.name}: ${s.count}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
        {p.stages.map((s, i) => (
          <div key={s.id} className="flex items-center gap-1 text-[10px] text-[#8A8F9C]">
            <span
              className="inline-block h-[7px] w-[7px] rounded-[2px]"
              style={{ background: stageColorAt(p.type, i) }}
              aria-hidden="true"
            />
            {s.name} {s.count}
          </div>
        ))}
      </div>
    </li>
  );
}

export function PipelinePanel({ pipelines }: { pipelines: BusinessData["pipelines"] }) {
  if (pipelines.length === 0) {
    return <p className="py-4 text-sm text-[#8A8F9C]">No pipeline data yet.</p>;
  }
  return (
    <ul className="space-y-4">
      {pipelines.map((p) => <PipelineRow key={p.type} pipeline={p} />)}
    </ul>
  );
}
