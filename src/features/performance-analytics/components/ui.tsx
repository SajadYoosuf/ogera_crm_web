"use client";

/** Small building blocks shared by the Performance Analytics screens. */

import type { ReactNode } from "react";
import { describeDelta, formatValue, KPI_KIND } from "../kpis";
import type { KpiKind, Metric, MetricKey } from "../types";

const TONE = {
  up: "bg-[#DCF5E6] text-[#157A44]",
  down: "bg-[#FDECEC] text-[#B42323]",
  flat: "bg-[#F0F3F1] text-[#5F6672]",
  new: "bg-[#E6EEF9] text-[#1565D8]",
} as const;

export function DeltaBadge({ metric, kind }: { metric: Pick<Metric, "delta" | "delta_pct" | "previous">; kind: KpiKind }) {
  const d = describeDelta(metric, kind);
  if (!d) return <span className="text-[11.5px] text-[#8A8F9C]">No earlier data</span>;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${TONE[d.tone]}`}>{d.text}</span>;
}

export function Card({ title, hint, action, className = "", children }: { title: string; hint?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-[20px] border border-[#E6EBE8] bg-white p-4 sm:p-5 ${className}`}>
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-['Sora',system-ui,sans-serif] text-[15px] font-semibold text-[#1A1C21]">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-[#8A8F9C]">{hint}</p> : null}
        </div>
        {action}
      </header>
      <div className="mt-4 flex min-w-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

export function MetricTile({ id, metric, previousLabel }: { id: MetricKey; metric: Metric; previousLabel: string }) {
  const kind = KPI_KIND[id];
  return (
    <li className="min-w-0 rounded-[20px] border border-[#E6EBE8] bg-white p-4" data-testid={`kpi-${id}`}>
      <p className="truncate text-[13px] font-medium text-[#5F6672]">{metric.label}</p>
      <p className="mt-2 truncate font-['Sora',system-ui,sans-serif] text-[24px] font-bold leading-none tracking-[-0.02em] tabular-nums text-[#1A1C21] sm:text-[26px]">
        {formatValue(metric.value, kind)}
      </p>
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <DeltaBadge metric={metric} kind={kind} />
        <span className="min-w-0 truncate text-[11.5px] text-[#8A8F9C]">{previousLabel}: {formatValue(metric.previous, kind)}</span>
      </div>
    </li>
  );
}

export function MetricGrid({ ids, kpis, previousLabel }: { ids: MetricKey[]; kpis: Record<MetricKey, Metric>; previousLabel: string }) {
  return (
    <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {ids.map((id) => <MetricTile key={id} id={id} metric={kpis[id]} previousLabel={previousLabel} />)}
    </ul>
  );
}

export function SkeletonGrid() {
  return (
    <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: 10 }, (_, i) => (
        <li key={i} className="h-[110px] animate-pulse rounded-[20px] border border-[#E6EBE8] bg-white" />
      ))}
    </ul>
  );
}

export function ErrorBanner({ message, retryable, onRetry, stale }: { message: string; retryable: boolean; onRetry: () => void; stale: boolean }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42323] ring-1 ring-[#F5C2C2]">
      <span className="min-w-0 break-words">{message}{stale ? " Showing the last data that loaded." : ""}</span>
      {retryable ? (
        <button type="button" onClick={onRetry} className="min-h-11 rounded-full bg-white px-4 font-semibold ring-1 ring-[#F5C2C2] hover:bg-[#FFF5F5]">Try again</button>
      ) : null}
    </div>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-[#F7F9F8] px-4 py-6 text-center text-sm text-[#6B7080]">{children}</p>;
}

export function MixBars({ items }: { items: { type: string; label: string; count: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (items.length === 0) return <EmptyNote>No activity logged in this period.</EmptyNote>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.type} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-[#3A3E4A]">{i.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[#1A1C21]">{i.count}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-[#F0F3F1]">
            <div className="h-2 rounded-full bg-[#0E7A4F]" style={{ width: `${Math.max(3, (i.count * 100) / max)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
