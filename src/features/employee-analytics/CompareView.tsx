"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import PeriodBar from "@/components/analytics/PeriodBar";
import { getCompare, getDirectory } from "./api/employeeAnalytics";
import { assignSlots, SERIES } from "./compare";
import { CompareCharts, Swatch } from "./components/compareCharts";
import { useApi } from "./hooks/useApi";
import { useUrlState } from "./hooks/useUrlState";
import { formatValue } from "./kpi";
import SectionNav from "./SectionNav";
import { Avatar, Banner, Card, Delta, Note, Skeleton } from "./components/ui";

const MAX = 4;

export default function CompareView() {
  const { period, setPeriod, get, set } = useUrlState();
  const ids = useMemo(() => (get("ids") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX), [get]);
  // Colour belongs to the person, so it is remembered across adds and removes.
  const [slots, setSlots] = useState(() => assignSlots({}, ids));
  if (ids.some((id) => !(id in slots)) || Object.keys(slots).length !== ids.length) setSlots(assignSlots(slots, ids));
  const asTable = get("view") === "table";
  const pkey = `${period.period}|${period.from ?? ""}|${period.to ?? ""}`;
  const people = useApi(`people|${pkey}`, (t) => getDirectory(t, period));
  const ready = ids.length >= 2;
  const cmp = useApi(`cmp|${ids.join(",")}|${pkey}`, ready ? (t) => getCompare(t, ids, period) : null);
  const options = (people.data?.employees ?? []).filter((e) => !ids.includes(e.id));
  const setIds = (next: number[]) => set("ids", next.length ? next.join(",") : null);

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}><h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Compare employees</h1></div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>
      <SectionNav />
      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-10 pt-5 sm:px-7">
        <PeriodBar value={period} onChange={setPeriod} busy={cmp.loading} onRefresh={cmp.reload} />

        <Card title="Who to compare" hint={`Pick two to ${MAX}. The best figure in each row is marked.`}>
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
            <ul className="flex min-w-0 flex-wrap gap-2" aria-label="Chosen employees">
              {ids.map((id) => {
                const e = people.data?.employees.find((x) => x.id === id);
                return (
                  <li key={id} className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full border border-[#E6EBE8] bg-[#F7F9F8] py-1 pl-3 pr-1 text-sm">
                    <Swatch slot={slots[id] ?? SERIES.length - 1} />
                    <span className="truncate font-semibold text-[#1A1C21]">{e?.name ?? `Employee ${id}`}</span>
                    <button type="button" aria-label={`Remove ${e?.name ?? id}`} onClick={() => setIds(ids.filter((x) => x !== id))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#6B7080] hover:bg-white">×</button>
                  </li>
                );
              })}
            </ul>
            {ids.length < MAX ? (
              <label className="min-w-0 sm:w-64"><span className="crm-field-label">Add someone</span>
                <select className="crm-select w-full" value="" onChange={(e) => { if (e.target.value) setIds([...ids, Number(e.target.value)]); }} disabled={!people.data}>
                  <option value="">{people.data ? "Choose an employee" : "Loading"}</option>
                  {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </label>
            ) : null}
          </div>
        </Card>

        {people.error ? <Banner message={people.error} retryable={people.retryable} onRetry={people.reload} stale={!!people.data} /> : null}
        {cmp.error ? <Banner message={cmp.error} retryable={cmp.retryable} onRetry={cmp.reload} stale={!!cmp.data} /> : null}
        {!ready ? <Note>Choose at least two employees to see them side by side.</Note> : null}
        {ready && !cmp.data && cmp.loading ? <Skeleton rows={5} /> : null}

        {cmp.data && ready ? (
          <div className="crm-segment self-start" role="group" aria-label="Show as">
            {[{ key: null, label: "Charts", on: !asTable }, { key: "table", label: "Table", on: asTable }].map((v) => (
              <button key={v.label} type="button" aria-pressed={v.on} onClick={() => set("view", v.key)} className="crm-segment-item">{v.label}</button>
            ))}
          </div>
        ) : null}

        {cmp.data && ready && !asTable && cmp.data.employees.every((e) => e.id in slots) ? <CompareCharts data={cmp.data} slots={slots} /> : null}

        {cmp.data && ready && asTable ? (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] table-fixed text-sm">
                <thead>
                  <tr className="border-b border-[#E6EBE8] align-bottom">
                    <th scope="col" className="w-[30%] pb-3 text-left text-xs font-medium text-[#6B7080]">Metric</th>
                    {cmp.data.employees.map((e) => (
                      <th key={e.id} scope="col" className="pb-3 pl-3 text-left font-normal">
                        <Link href={`/dashboard/employee-analytics/employee/${e.id}`} className="flex min-w-0 flex-col gap-1 hover:underline">
                          <span className="flex min-w-0 items-center gap-2"><Avatar name={e.name} size={28} /><span className="truncate font-semibold text-[#1A1C21]">{e.name}</span></span>
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cmp.data.metrics.map((m) => (
                    <tr key={m.key} className="border-t border-[#EEF1EF]">
                      <th scope="row" className="py-2.5 pr-2 text-left font-normal text-[#3A3E4A]">{m.label}</th>
                      {cmp.data!.employees.map((e) => {
                        const cell = m.values[String(e.id)];
                        const best = m.best === e.id;
                        return (
                          <td key={e.id} className={`py-2.5 pl-3 align-top ${best ? "bg-[#F1FAF5]" : ""}`}>
                            <span className="flex flex-col items-start gap-1">
                              <span className={`tabular-nums ${best ? "font-bold text-[#0E4D3A]" : "text-[#1A1C21]"}`}>{formatValue(cell.value, m.kind)}{best ? <span className="ml-1.5 text-[11px] font-semibold text-[#157A44]">Best</span> : null}</span>
                              <Delta cell={cell} kind={m.kind} better={m.better} />
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
