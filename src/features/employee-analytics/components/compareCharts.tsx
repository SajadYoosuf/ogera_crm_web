"use client";

/** Side-by-side charts. Every figure is also written out, so colour is never the only way to tell people apart. */

import { useState } from "react";
import { type CompareMetric, groupMetrics, SERIES } from "../compare";
import { formatValue } from "../kpi";
import type { CompareData } from "../types";
import { Card, Delta, Note } from "./ui";

type Person = CompareData["employees"][number];
type Slots = Record<number, number>;

export function Swatch({ slot }: { slot: number }) {
  return <i aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SERIES[slot] }} />;
}

const dayName = (ago: number) => (ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`);

export function ActivityLines({ people, slots }: { people: Person[]; slots: Slots }) {
  const [active, setActive] = useState<number | null>(null);
  const days = people[0]?.spark.length ?? 0;
  const peak = Math.max(0, ...people.flatMap((p) => p.spark));
  if (!days || !peak) return <Note>No activity was logged by these people in the last {days} days.</Note>;

  const max = Math.max(4, Math.ceil(peak / 4) * 4); // round up so the middle gridline is a whole number
  const x = (i: number) => (days > 1 ? (i * 100) / (days - 1) : 50);
  const y = (v: number) => 100 - (v * 100) / max;
  const totals = people.map((p) => `${p.name} ${p.spark.reduce((a, b) => a + b, 0)}`).join(", ");

  return (
    <figure className="min-w-0">
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
        {people.map((p) => (
          <li key={p.id} className="flex min-w-0 items-center gap-2">
            <Swatch slot={slots[p.id]} />
            <span className="truncate text-[#3A3E4A]">{p.name}</span>
            <span className="font-semibold tabular-nums text-[#1A1C21]">{p.spark.reduce((a, b) => a + b, 0)}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <div aria-hidden className="flex w-6 flex-col justify-between text-right text-[11px] tabular-nums text-[#8A8F9C]">
          <span className="-translate-y-1.5">{max}</span><span>{max / 2}</span><span className="translate-y-1.5">0</span>
        </div>
        <div className="relative h-44 min-w-0 flex-1 sm:h-56" onMouseLeave={() => setActive(null)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`Activities per day over ${days} days. Totals: ${totals}`} className="absolute inset-0 h-full w-full overflow-visible">
            {[0, 50, 100].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="#E6EBE8" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
            {active !== null ? <line x1={x(active)} x2={x(active)} y1="0" y2="100" stroke="#9AA39E" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
            {people.map((p) => (
              <polyline key={p.id} points={p.spark.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={SERIES[slots[p.id]]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {active !== null ? people.map((p) => (
            <i key={p.id} aria-hidden className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" style={{ left: `${x(active)}%`, top: `${y(p.spark[active])}%`, background: SERIES[slots[p.id]] }} />
          )) : null}
          {/* One column per day: a far bigger target than the 2px line, for mouse, touch and keyboard. */}
          <div className="absolute inset-0 flex">
            {Array.from({ length: days }, (_, i) => (
              <button key={i} type="button" aria-label={`${dayName(days - 1 - i)}: ${people.map((p) => `${p.name} ${p.spark[i]}`).join(", ")}`}
                onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onClick={() => setActive(i)} onBlur={() => setActive(null)} className="min-w-0 flex-1 cursor-crosshair rounded outline-none focus-visible:bg-black/[0.06]" />
            ))}
          </div>
          {active !== null ? (
            <div role="status" className={`pointer-events-none absolute top-0 z-10 max-w-[75%] rounded-lg border border-[#E6EBE8] bg-white px-3 py-2 text-xs ${x(active) > 50 ? "-translate-x-[calc(100%+10px)]" : "translate-x-2.5"}`} style={{ left: `${x(active)}%` }}>
              <p className="mb-1 font-semibold text-[#1A1C21]">{dayName(days - 1 - active)}</p>
              {people.map((p) => (
                <p key={p.id} className="flex items-center gap-1.5 whitespace-nowrap"><Swatch slot={slots[p.id]} /><span className="truncate text-[#3A3E4A]">{p.name}</span><span className="ml-auto pl-2 font-semibold tabular-nums">{p.spark[active]}</span></p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <figcaption className="ml-8 mt-2 flex justify-between text-[11.5px] text-[#8A8F9C]"><span>{dayName(days - 1)}</span><span>Today</span></figcaption>
    </figure>
  );
}

function MetricBars({ metric, people, slots }: { metric: CompareMetric; people: Person[]; slots: Slots }) {
  // A percent is read against 100; everything else against the largest figure in this chart.
  const max = metric.kind === "rate" ? 100 : Math.max(...people.map((p) => Number(metric.values[String(p.id)].value ?? 0)));
  return (
    <li className="min-w-0">
      <h3 className="flex items-baseline justify-between gap-2 text-[13px] font-semibold text-[#1A1C21]">
        {metric.label}
        {metric.better === "low" ? <span className="shrink-0 text-[11.5px] font-normal text-[#8A8F9C]">Shorter is better</span> : null}
      </h3>
      <ul className="mt-2 space-y-3">
        {people.map((p) => {
          const cell = metric.values[String(p.id)];
          const value = Number(cell.value ?? 0);
          return (
            <li key={p.id} className="min-w-0">
              <div className="flex items-center justify-between gap-2 text-[12.5px]">
                <span className="min-w-0 truncate text-[#6B7080]">{p.name}</span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {metric.best === p.id ? <span className="text-[11px] font-semibold text-[#157A44]">Best</span> : null}
                  <span className="font-semibold tabular-nums text-[#1A1C21]">{cell.value === null ? "No data" : formatValue(cell.value, metric.kind)}</span>
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-r bg-[#F0F3F1]">
                <div className="h-2.5 rounded-r" style={{ width: `${value > 0 ? Math.max(2, (value * 100) / max) : 0}%`, background: SERIES[slots[p.id]] }} />
              </div>
              <div className="mt-1"><Delta cell={cell} kind={metric.kind} better={metric.better} /></div>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export function CompareCharts({ data, slots }: { data: CompareData; slots: Slots }) {
  const { groups, empty } = groupMetrics(data.metrics);
  return (
    <>
      <Card title={`Daily activity, last ${data.spark_days} days`} hint="Calls, messages, visits and notes. Point at a day to read it. This chart does not follow the period above.">
        <ActivityLines people={data.employees} slots={slots} />
      </Card>
      {groups.map((g) => (
        <Card key={g.title} title={g.title}>
          <ul className="grid min-w-0 gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
            {g.metrics.map((m) => <MetricBars key={m.key} metric={m} people={data.employees} slots={slots} />)}
          </ul>
        </Card>
      ))}
      {empty.length > 0 ? <Note>Nothing to chart in this period for: {empty.map((m) => m.label).join(", ")}.</Note> : null}
    </>
  );
}
