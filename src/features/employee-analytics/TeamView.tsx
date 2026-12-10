"use client";

import { useMemo, useState } from "react";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import PeriodBar from "@/components/analytics/PeriodBar";
import { formatDate } from "@/lib/shared/format";
import { getDirectory } from "./api/employeeAnalytics";
import { useApi } from "./hooks/useApi";
import { useUrlState } from "./hooks/useUrlState";
import SectionNav from "./SectionNav";
import { exportRoster } from "./exportRoster";
import { FocusPanel, Roster, SellersPanel, TotalsBand } from "./components/team";
import { Banner, Card, Note, Skeleton } from "./components/ui";
import { focusGroups, needsAttention } from "./team";
import type { DirectoryRow } from "./types";

type SortKey = "name" | "sales_value" | "leads_converted" | "conversion_rate" | "activities" | "followups_completed" | "overdue" | "median_response_min" | "attainment";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "sales_value", label: "Sales value" }, { key: "leads_converted", label: "Conversions" }, { key: "activities", label: "Activities" },
  { key: "overdue", label: "Overdue follow-ups" }, { key: "median_response_min", label: "First response" }, { key: "attainment", label: "Target progress" }, { key: "name", label: "Name" },
];

const num = (r: DirectoryRow, key: SortKey): number | null => {
  if (key === "name") return null;
  if (key === "attainment") return r.attainment;
  const v = r.metrics[key]?.value;
  return v === null || v === undefined ? null : Number(v);
};

export default function TeamView() {
  const { period, setPeriod, get, set, carry } = useUrlState();
  const pkey = `${period.period}|${period.from ?? ""}|${period.to ?? ""}`;
  const { data, loading, error, retryable, reload } = useApi(`team|${pkey}`, (t) => getDirectory(t, period));
  const [query, setQuery] = useState("");
  const sort = (SORTS.find((s) => s.key === get("sort"))?.key ?? "sales_value") as SortKey;
  const attentionOnly = get("attention") === "1";
  const flag = get("flag");

  const rows = useMemo(() => {
    let list = data?.employees ?? [];
    if (query.trim()) list = list.filter((r) => r.name.toLowerCase().includes(query.trim().toLowerCase()));
    if (attentionOnly) list = list.filter((r) => r.flags.some(needsAttention));
    if (flag) list = list.filter((r) => r.flags.some((f) => f.code === flag && needsAttention(f)));
    const lowIsBetter = sort === "overdue" || sort === "median_response_min";
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      const x = num(a, sort), y = num(b, sort);
      if (x === null && y === null) return a.name.localeCompare(b.name);
      if (x === null) return 1;
      if (y === null) return -1;
      return (lowIsBetter ? x - y : y - x) || a.name.localeCompare(b.name);
    });
  }, [data, query, sort, attentionOnly, flag]);

  const href = (id: number) => `/dashboard/employee-analytics/employee/${id}${carry}`;
  const kpis = data?.team.kpis;

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}><h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Employee analytics</h1></div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>
      <SectionNav />

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-10 pt-5 sm:px-7">
        <PeriodBar value={period} onChange={setPeriod} busy={loading} onRefresh={reload} />
        {data ? <p className="text-xs text-[#6B7080]">{formatDate(data.period.date_from)} – {formatDate(data.period.date_to)}, compared with {formatDate(data.previous_period.date_from)} – {formatDate(data.previous_period.date_to)}</p> : null}
        {error ? <Banner message={error} retryable={retryable} onRetry={reload} stale={!!data} /> : null}
        {!data && loading ? <Skeleton rows={6} /> : null}

        {data && kpis ? (
          <>
            <TotalsBand kpis={kpis} />
            {data.employees.length > 0 ? (
              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                <FocusPanel groups={focusGroups(data.employees)} size={data.employees.length} active={flag} onPick={(code) => set("flag", code)} />
                <SellersPanel rows={data.employees} href={href} />
              </div>
            ) : null}

            <Card>
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="min-w-0 sm:w-64"><span className="crm-field-label">Find someone</span>
                    <input type="search" className="crm-input w-full" placeholder="Name" value={query} onChange={(e) => setQuery(e.target.value)} />
                  </label>
                  <label className="min-w-0 sm:w-52"><span className="crm-field-label">Sort by</span>
                    <select className="crm-select w-full" value={sort} onChange={(e) => set("sort", e.target.value === "sales_value" ? null : e.target.value)}>
                      {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={attentionOnly} onClick={() => set("attention", attentionOnly ? null : "1")}
                  className={`min-h-11 rounded-full border px-4 text-[13px] font-semibold ${attentionOnly ? "border-[#0E7A4F] bg-[#E7F5EE] text-[#0E4D3A]" : "border-[#E6EBE8] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]"}`}>
                  Needs attention ({data.employees.filter((r) => r.flags.some(needsAttention)).length})
                </button>
                <button type="button" disabled={rows.length === 0} onClick={() => exportRoster(rows, data.period.date_from, data.period.date_to)}
                  className="min-h-11 rounded-full border border-[#E6EBE8] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7] disabled:opacity-50">
                  Export CSV
                </button>
                </div>
              </div>

              <div className="mt-4" role="region" aria-label="People">
                {rows.length === 0
                  ? <Note>{data.employees.length === 0 ? "No employees to show yet." : "No one matches these filters."}</Note>
                  : <Roster rows={rows} spark_days={data.spark_days} href={href} />}
              </div>
            </Card>
          </>
        ) : null}
      </div>
    </div>
  );
}
