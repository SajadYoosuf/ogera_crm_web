"use client";

/** Business tab charts: lead funnel, source ranking, activity trend and contact pipelines. */

import { useState, type PointerEvent } from "react";
import { shortDay } from "@/features/dashboard/format";
import type { PerformanceData } from "../api/types";

type BusinessData = PerformanceData["business"];

const EMPTY = "py-4 text-sm text-[#6B7080]";

// ── Funnel ──────────────────────────────────────────────────────────────────

const FUNNEL_COLORS = ["#5BB894", "#2DA87A", "#1A8D64", "#117250", "#0E4D3A"];

export function FunnelChart({ funnel }: { funnel: BusinessData["funnel"] }) {
  if (funnel.length === 0) return <p className={EMPTY}>No lead data for this period.</p>;
  const max = Math.max(1, ...funnel.map((s) => s.count));
  return (
    <ul className="space-y-2" aria-label="Lead funnel">
      {funnel.map((stage, i) => {
        const pct = (stage.count / max) * 100;
        return (
          <li key={stage.slug} className="grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_2.5rem]">
            <span className="truncate text-right text-[12.5px] font-medium text-[#3A3E4A]" title={stage.name}>{stage.name}</span>
            {/* Centred bars narrow step by step, which is what makes it read as a funnel. */}
            <div className="flex h-10 items-center justify-center rounded-xl bg-[#F4F8F6]" aria-hidden="true">
              <div
                className="perf-grow flex h-full min-w-[2.75rem] items-center justify-center rounded-xl"
                style={{ width: `${Math.max(pct, 8)}%`, background: FUNNEL_COLORS[Math.min(i, FUNNEL_COLORS.length - 1)] }}
              >
                <span className="font-['Sora',system-ui,sans-serif] text-[14px] font-bold tabular-nums text-white">{stage.count}</span>
              </div>
            </div>
            <span className="text-xs tabular-nums text-[#8A8F9C]">{Math.round(pct)}%</span>
          </li>
        );
      })}
    </ul>
  );
}

// ── Sources ─────────────────────────────────────────────────────────────────

const rateTone = (rate: number) =>
  rate >= 30 ? { bg: "#DCF5E6", text: "#157A44" } : rate >= 10 ? { bg: "#FEF0CE", text: "#9A5B05" } : { bg: "#EEF1F5", text: "#5F6672" };

export function SourceBars({ sources }: { sources: BusinessData["sources"] }) {
  if (sources.length === 0) return <p className={EMPTY}>No lead source data for this period.</p>;
  const ranked = [...sources].sort((a, b) => b.count - a.count);
  const max = Math.max(1, ranked[0]?.count ?? 1);
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_4.5rem] gap-3 border-b border-[#EDF0EE] px-1 pb-2 text-[11px] font-semibold text-[#8A8F9C] sm:grid-cols-[minmax(0,1fr)_4rem_4rem_4.5rem]">
        <span>Source</span><span className="hidden text-right sm:block">Leads</span><span className="text-right">Won</span><span className="text-right">Rate</span>
      </div>
      <ol aria-label="Lead source breakdown">
        {ranked.map((s) => {
          const rate = s.count > 0 ? Math.round((s.converted / s.count) * 100) : 0;
          const tone = rateTone(rate);
          return (
            <li key={s.source_id ?? s.name} className="grid grid-cols-[minmax(0,1fr)_3.5rem_4.5rem] items-center gap-3 border-b border-[#F1F4F2] px-1 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_4rem_4rem_4.5rem]">
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-medium text-[#1A1C21]" title={s.name}>{s.name}</p>
                <div className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
                  <div className="perf-grow absolute inset-y-0 left-0 rounded-full bg-[#BFD4F5]" style={{ width: `${(s.count / max) * 100}%` }} />
                  <div className="perf-grow absolute inset-y-0 left-0 rounded-full bg-[#0E7A4F]" style={{ width: `${(s.converted / max) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-[#8A8F9C] sm:hidden">{s.count} leads</p>
              </div>
              <span className="hidden text-right font-['Sora',system-ui,sans-serif] text-[14px] font-semibold tabular-nums text-[#3A3E4A] sm:block">{s.count}</span>
              <span className="text-right font-['Sora',system-ui,sans-serif] text-[14px] font-bold tabular-nums text-[#0B3D2E]">{s.converted}</span>
              <span className="justify-self-end rounded-full px-2 py-0.5 text-center text-[12px] font-semibold tabular-nums" style={{ background: tone.bg, color: tone.text }}>{rate}%</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Busiest weekday ──────────────────────────────────────────────────────────

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Activity per weekday, summed over the period. Needs daily points: weekly points cannot say which day was busy. */
export function WeekdayBars({ trend, daysPerPoint }: { trend: BusinessData["trend"]; daysPerPoint: number }) {
  if (daysPerPoint > 1) return <p className={EMPTY}>Pick Today, 7 days or This month to see which weekday is busiest.</p>;
  const sums = WEEKDAYS.map(() => 0);
  for (const d of trend) {
    const [y, m, day] = d.date.split("-").map(Number);
    const index = (new Date(y, m - 1, day).getDay() + 6) % 7; // Monday first
    sums[index] += d.total;
  }
  const max = Math.max(...sums);
  if (max === 0) return <p className={EMPTY}>No activity in this period.</p>;
  const best = sums.indexOf(max);
  return (
    <div role="img" aria-label={`Busiest day is ${WEEKDAYS[best]} with ${max} activities`} className="flex flex-1 flex-col">
      <div className="flex min-h-[190px] flex-1 items-end gap-2 sm:gap-3">
        {sums.map((value, i) => (
          <div key={WEEKDAYS[i]} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
            <span className={`text-xs font-semibold tabular-nums ${i === best ? "text-[#0E7A4F]" : "text-transparent"}`}>{value}</span>
            <div className="flex w-full flex-1 items-end rounded-full bg-[#F1F4F2]">
              <div className={`w-full rounded-full ${i === best ? "bg-[#0E7A4F]" : "bg-[#C9D6CF]"}`} style={{ height: `${Math.max(8, (value / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden="true">
        {WEEKDAYS.map((w, i) => <span key={w} className={`min-w-0 flex-1 text-center text-xs ${i === best ? "font-semibold text-[#1A1C21]" : "text-[#8A8F9C]"}`}>{w}</span>)}
      </div>
    </div>
  );
}

// ── Three small figures under a chart ────────────────────────────────────────

export function StatTiles({ items }: { items: { label: string; value: string; color: string }[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((item) => (
        <li key={item.label} className="min-w-0 rounded-xl border border-[#EDF0EE] bg-[#FAFCFB] p-3 sm:p-4" style={{ borderBottom: `3px solid ${item.color}` }}>
          <p className="truncate font-['Sora',system-ui,sans-serif] text-[18px] font-bold tabular-nums text-[#1A1C21] sm:text-[22px]">{item.value}</p>
          <p className="mt-0.5 truncate text-xs text-[#8A8F9C]">{item.label}</p>
        </li>
      ))}
    </ul>
  );
}

// ── Trend ───────────────────────────────────────────────────────────────────

const W = 640;
const H = 200;
const TOP = 12;

function smooth(points: readonly (readonly [number, number])[]): string {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const mid = (points[i - 1][0] + points[i][0]) / 2;
    d += ` C ${mid} ${points[i - 1][1]}, ${mid} ${points[i][1]}, ${points[i][0]} ${points[i][1]}`;
  }
  return d;
}

/** Round the top of the scale up to a tidy number so the grid lines read 0, 5, 10, 15 and so on. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(value)));
  for (const m of [1, 2, 2.5, 5, 10]) if (value <= m * step) return m * step;
  return 10 * step;
}

export function TrendChart({ trend, daysPerPoint }: { trend: BusinessData["trend"]; daysPerPoint: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const empty = trend.length === 0 || trend.every((d) => d.total === 0 && d.calls === 0);
  if (empty) return <p className={EMPTY}>{daysPerPoint > 1 ? "No activity in these weeks." : "No activity in these days."}</p>;

  const top = niceMax(Math.max(...trend.map((d) => d.total), ...trend.map((d) => d.calls)));
  const x = (i: number) => (trend.length < 2 ? W / 2 : (i / (trend.length - 1)) * W);
  const y = (v: number) => H - (v / top) * (H - TOP);
  const total = trend.map((d, i) => [x(i), y(d.total)] as const);
  const calls = trend.map((d, i) => [x(i), y(d.calls)] as const);
  const totalLine = trend.length > 1 ? smooth(total) : "";
  const gridValues = [0, 1, 2, 3, 4].map((n) => (top / 4) * n);

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setHover(Math.max(0, Math.min(trend.length - 1, Math.round(ratio * (trend.length - 1)))));
  };
  const at = hover != null ? trend[hover] : null;
  const leftPct = hover != null ? (trend.length < 2 ? 50 : (hover / (trend.length - 1)) * 100) : 0;
  const label = (i: number) => shortDay(trend[i].date);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#6B7080]">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-[#B45309]" aria-hidden="true" />Activities</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-[#1565D8]" aria-hidden="true" />Calls</span>
        {daysPerPoint > 1 ? <span>Each point is {daysPerPoint} days</span> : null}
      </div>

      <div className="flex min-w-0 gap-2">
        <div className="flex h-[200px] w-7 shrink-0 flex-col-reverse justify-between text-right text-[11px] tabular-nums text-[#8A8F9C]" aria-hidden="true">
          {gridValues.map((v) => <span key={v} className="leading-none">{Number.isInteger(v) ? v : v.toFixed(1)}</span>)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-[200px] touch-pan-y" onPointerMove={onMove} onPointerLeave={() => setHover(null)} onPointerDown={onMove}>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`Activity trend: ${trend.reduce((s, d) => s + d.total, 0)} activities, ${trend.reduce((s, d) => s + d.calls, 0)} calls`}>
              {gridValues.map((v) => <line key={v} x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="#E8EEEA" strokeWidth="1" strokeDasharray={v === 0 ? undefined : "3 4"} vectorEffect="non-scaling-stroke" />)}
              {trend.length > 1 ? (
                <>
                  <path d={`${totalLine} L ${W} ${H} L 0 ${H} Z`} fill="#B45309" opacity="0.1" />
                  <path d={totalLine} fill="none" stroke="#B45309" strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  <path d={smooth(calls)} fill="none" stroke="#1565D8" strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </>
              ) : null}
            </svg>
            {trend.length === 1 ? (
              <>
                <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#B45309]" style={{ left: "50%", top: `${(total[0][1] / H) * 100}%` }} />
                <span className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1565D8]" style={{ left: "50%", top: `${(calls[0][1] / H) * 100}%` }} />
              </>
            ) : null}
            {at && hover != null ? (
              <>
                <span className="pointer-events-none absolute inset-y-0 w-px bg-[#0B3D2E]/25" style={{ left: `${leftPct}%` }} aria-hidden="true" />
                <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#B45309]" style={{ left: `${leftPct}%`, top: `${(total[hover][1] / H) * 100}%` }} aria-hidden="true" />
                <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#1565D8]" style={{ left: `${leftPct}%`, top: `${(calls[hover][1] / H) * 100}%` }} aria-hidden="true" />
                <div
                  className="pointer-events-none absolute top-1 z-10 w-36 rounded-xl bg-[#0B3D2E] px-3 py-2 text-xs text-white"
                  style={{ left: `${leftPct}%`, transform: `translateX(${leftPct > 65 ? "calc(-100% - 10px)" : "10px"})` }}
                  role="status"
                >
                  <p className="font-semibold">{label(hover)}</p>
                  <p className="mt-1 flex justify-between text-white/80"><span>Activities</span><b className="tabular-nums text-white">{at.total}</b></p>
                  <p className="flex justify-between text-white/80"><span>Calls</span><b className="tabular-nums text-white">{at.calls}</b></p>
                </div>
              </>
            ) : null}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-[#8A8F9C]" aria-hidden="true">
            <span>{label(0)}</span>
            {trend.length > 4 ? <span>{label(Math.floor((trend.length - 1) / 2))}</span> : null}
            <span>{label(trend.length - 1)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Contact pipelines ────────────────────────────────────────────────────────

type PipelineItem = BusinessData["pipelines"][number];

const TYPE_LABEL: Record<string, string> = { consumer: "Consumer", partner: "Partner", dealer: "Dealer" };

// Stage colours ordered lightest to darkest per pipeline type.
const TYPE_PALETTES: Record<string, string[]> = {
  consumer: ["#C7E5DA", "#5BB894", "#2DA87A", "#117250", "#0E4D3A"],
  partner: ["#DDD5FF", "#A692F5", "#7B65E8", "#4B2FC0", "#2D1B8C"],
  dealer: ["#FFE2B5", "#F5C06A", "#D97706", "#92400E", "#5C2800"],
};
const stageColor = (type: string, index: number) => {
  const palette = TYPE_PALETTES[type] ?? TYPE_PALETTES.consumer;
  return palette[index % palette.length];
};

function PipelineRow({ pipeline: p }: { pipeline: PipelineItem }) {
  return (
    <li className="min-w-0 rounded-2xl border border-[#EDF0EE] bg-[#FAFCFB] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-semibold text-[#1A1C21]">{TYPE_LABEL[p.type] ?? p.type}</span>
        <span className="font-['Sora',system-ui,sans-serif] text-[20px] font-bold tabular-nums text-[#0B3D2E]">{p.total}</span>
      </div>
      <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full bg-[#E4ECE7]" aria-hidden="true">
        {p.stages.map((s, i) => (
          <div key={s.id} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flex: s.count, background: stageColor(p.type, i) }} title={`${s.name}: ${s.count}`} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {p.stages.map((s, i) => (
          <li key={s.id} className="flex min-w-0 items-center gap-1.5 text-xs text-[#5F6672]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: stageColor(p.type, i) }} aria-hidden="true" />
            <span className="truncate">{s.name}</span>
            <b className="font-semibold tabular-nums text-[#1A1C21]">{s.count}</b>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function PipelinePanel({ pipelines }: { pipelines: BusinessData["pipelines"] }) {
  if (pipelines.length === 0) return <p className={EMPTY}>No pipeline data yet.</p>;
  return <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{pipelines.map((p) => <PipelineRow key={p.type} pipeline={p} />)}</ul>;
}
