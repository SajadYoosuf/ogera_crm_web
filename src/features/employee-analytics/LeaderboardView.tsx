"use client";

import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import PeriodBar from "@/components/analytics/PeriodBar";
import { getLeaderboard } from "./api/employeeAnalytics";
import { useApi } from "./hooks/useApi";
import { useUrlState } from "./hooks/useUrlState";
import { formatValue } from "./kpi";
import SectionNav from "./SectionNav";
import { Board } from "./components/leaderboard";
import { Banner, Skeleton } from "./components/ui";

export default function LeaderboardView() {
  const { period, setPeriod, get, set, carry } = useUrlState();
  const metric = get("metric") ?? "sales_value";
  const pkey = `${period.period}|${period.from ?? ""}|${period.to ?? ""}`;
  const { data, loading, error, retryable, reload } = useApi(`lb|${metric}|${pkey}`, (t) => getLeaderboard(t, metric, period));
  const kind = data?.metric.kind ?? "count";
  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}><h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Leaderboard</h1></div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>
      <SectionNav />
      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-10 pt-5 sm:px-7">
        <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <label className="min-w-0 lg:w-72"><span className="crm-field-label">Rank by</span>
            <select className="crm-select w-full" value={metric} onChange={(e) => set("metric", e.target.value === "sales_value" ? null : e.target.value)}>
              {(data?.metrics ?? [{ key: metric, label: metric }]).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </label>
          <PeriodBar value={period} onChange={setPeriod} busy={loading} onRefresh={reload} />
        </div>
        {error ? <Banner message={error} retryable={retryable} onRetry={reload} stale={!!data} /> : null}
        {!data && loading ? <Skeleton rows={6} /> : null}
        {data ? (
          <>
            <div className="min-w-0">
              <h2 className="font-['Sora',system-ui,sans-serif] text-[18px] font-semibold text-[#1A1C21]">{data.metric.label}</h2>
              <p className="text-xs text-[#6B7080]">{data.metric.better === "low" ? "Lower is better. " : ""}{data.team_total !== null ? `Team total ${formatValue(data.team_total, kind)}` : "This is a rate, so there is no team total"}</p>
            </div>
            <Board entries={data.entries} kind={kind} better={data.metric.better} href={(id) => `/dashboard/employee-analytics/employee/${id}${carry}`} />
          </>
        ) : null}
      </div>
    </div>
  );
}
