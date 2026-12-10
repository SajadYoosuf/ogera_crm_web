"use client";

import Link from "next/link";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import { formatDate, initials } from "@/lib/shared/format";
import { useOverview } from "./hooks/useAnalytics";
import { usePeriodParam } from "./hooks/usePeriodParam";
import { formatValue, KPI_ORDER } from "./kpis";
import PeriodBar from "@/components/analytics/PeriodBar";
import TrendChart from "./components/TrendChart";
import { Card, DeltaBadge, EmptyNote, ErrorBanner, MetricGrid, MixBars, SkeletonGrid } from "./components/ui";
import type { RankedEmployee } from "./types";

export default function OverviewView() {
  const [period, setPeriod, carry] = usePeriodParam();
  const { data, loading, error, retryable, reload } = useOverview(period);
  const range = data ? `${formatDate(data.period.date_from)} – ${formatDate(data.period.date_to)}` : "";
  const previous = data ? `${formatDate(data.previous_period.date_from)} – ${formatDate(data.previous_period.date_to)}` : "";

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Performance Analytics</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-8 pt-5 sm:px-7">
        <PeriodBar value={period} onChange={setPeriod} busy={loading} onRefresh={reload} />
        {data ? <p className="text-xs text-[#6B7080]">{range} compared with {previous}</p> : null}
        {error ? <ErrorBanner message={error} retryable={retryable} onRetry={reload} stale={!!data} /> : null}

        {!data ? (
          loading ? <SkeletonGrid /> : null
        ) : (
          <>
            <MetricGrid ids={KPI_ORDER} kpis={data.kpis} previousLabel="Before" />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card title="Activity trend" hint={data.trend_days_per_point > 1 ? "Whole team, by week" : "Whole team, per day"} className="lg:col-span-2">
                <TrendChart trend={data.trend} daysPerPoint={data.trend_days_per_point} />
              </Card>
              <Card title="Activity mix" hint="What the team logged">
                <MixBars items={data.activity_mix} />
              </Card>
            </div>

            <Card title="Top performers" hint={`Ranked by sales value, then conversions · ${data.team_size} on the team`}>
              {data.top_performers.length === 0 ? <EmptyNote>No employees to rank yet.</EmptyNote> : (
                <ul className="divide-y divide-[#EEF1EF]">
                  {data.top_performers.map((r) => <PersonRow key={r.employee_id} row={r} carry={carry} />)}
                </ul>
              )}
            </Card>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card title="Rising" hint="Biggest gain on the previous period">
                <MoverList rows={data.risers} carry={carry} empty="Nobody improved on the previous period." />
              </Card>
              <Card title="Slipping" hint="Biggest drop on the previous period">
                <MoverList rows={data.fallers} carry={carry} empty="Nobody dropped from the previous period." />
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function PersonRow({ row, carry }: { row: RankedEmployee; carry: string }) {
  return (
    <li>
      <Link
        href={`/dashboard/performance-analytics/employee/${row.employee_id}${carry}`}
        className="flex min-h-14 min-w-0 items-center gap-3 py-2 hover:bg-[#F7F9F8] focus-visible:outline-2 focus-visible:outline-[#0E4D3A]"
      >
        <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-[#6B7080]">{row.rank}</span>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E7F5EE] text-xs font-semibold text-[#0E4D3A]" aria-hidden="true">{initials(row.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-[#1A1C21]">{row.name}</span>
          <span className="block truncate text-xs text-[#8A8F9C]">{row.role_name} · {row.converted_leads.value} converted</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-sm font-semibold tabular-nums text-[#1A1C21]">{formatValue(row.sales_value.value, "money")}</span>
          <DeltaBadge metric={row.sales_value} kind="money" />
        </span>
      </Link>
    </li>
  );
}

function MoverList({ rows, carry, empty }: { rows: RankedEmployee[]; carry: string; empty: string }) {
  if (rows.length === 0) return <EmptyNote>{empty}</EmptyNote>;
  return <ul className="divide-y divide-[#EEF1EF]">{rows.map((r) => <PersonRow key={r.employee_id} row={r} carry={carry} />)}</ul>;
}
