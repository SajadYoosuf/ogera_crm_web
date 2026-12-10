"use client";

import Link from "next/link";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { formatDate } from "@/lib/shared/format";
import { useScorecard } from "./hooks/useAnalytics";
import { usePeriodParam } from "./hooks/usePeriodParam";
import { formatValue, KPI_KIND, KPI_ORDER } from "./kpis";
import PeriodBar from "@/components/analytics/PeriodBar";
import TrendChart from "./components/TrendChart";
import { Card, ErrorBanner, MetricGrid, MixBars, SkeletonGrid } from "./components/ui";
import type { MetricKey } from "./types";

const OUTCOME_LABEL = { done: "Done", not_now: "Not now", no_answer: "No answer", none: "No outcome" } as const;
const TEAM_ROWS: MetricKey[] = ["sales_value", "sales_count", "converted_leads", "conversion_rate", "completed_followups", "assigned_leads"];

/** One employee's numbers. employeeId "me" is the signed-in person's own card (no rank, no peers). */
export default function ScorecardView({ employeeId }: { employeeId: number | "me" }) {
  const { user } = useAuth();
  const [period, setPeriod, carry] = usePeriodParam();
  const { data, loading, error, retryable, reload } = useScorecard(employeeId, period);
  const head = isLeadHead(user);
  const title = employeeId === "me" ? "My performance" : (data?.employee.name ?? "Scorecard");
  const previous = data ? `${formatDate(data.previous_period.date_from)} – ${formatDate(data.previous_period.date_to)}` : "";

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">{title}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-8 pt-5 sm:px-7">
        {employeeId !== "me" && head ? (
          <Link href={`/dashboard/performance-analytics${carry}`} className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-[#0E4D3A] hover:underline">← Back to overview</Link>
        ) : null}
        {data && employeeId !== "me" ? <p className="text-sm text-[#6B7080]">{data.employee.role_name}</p> : null}

        <PeriodBar value={period} onChange={setPeriod} busy={loading} onRefresh={reload} />
        {data ? <p className="text-xs text-[#6B7080]">Compared with {previous}</p> : null}
        {error ? <ErrorBanner message={error} retryable={retryable} onRetry={reload} stale={!!data} /> : null}

        {!data ? (
          loading ? <SkeletonGrid /> : null
        ) : (
          <>
            <MetricGrid ids={KPI_ORDER} kpis={data.kpis} previousLabel="Before" />

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card title="Activity trend" hint={data.trend_days_per_point > 1 ? "By week" : "Per day"} className="lg:col-span-2">
                <TrendChart trend={data.trend} daysPerPoint={data.trend_days_per_point} />
              </Card>
              <Card title="Follow-ups right now" hint="Open work, not tied to the period">
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F7F9F8] p-3">
                    <dt className="text-xs text-[#6B7080]">Pending</dt>
                    <dd className="mt-1 font-['Sora',system-ui,sans-serif] text-2xl font-bold tabular-nums">{data.live.pending_followups}</dd>
                  </div>
                  <div className={`rounded-xl p-3 ${data.live.overdue_followups ? "bg-[#FDECEC]" : "bg-[#F7F9F8]"}`}>
                    <dt className="text-xs text-[#6B7080]">Overdue</dt>
                    <dd className={`mt-1 font-['Sora',system-ui,sans-serif] text-2xl font-bold tabular-nums ${data.live.overdue_followups ? "text-[#B42323]" : ""}`}>{data.live.overdue_followups}</dd>
                  </div>
                </dl>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card title="Activity mix" hint="What was logged">
                <MixBars items={data.activity_mix} />
              </Card>
              <Card title="Outcomes" hint="How logged activities ended">
                <ul className="space-y-2 text-sm">
                  {(Object.keys(OUTCOME_LABEL) as (keyof typeof OUTCOME_LABEL)[]).map((k) => (
                    <li key={k} className="flex items-center justify-between gap-3">
                      <span className="text-[#3A3E4A]">{OUTCOME_LABEL[k]}</span>
                      <span className="font-semibold tabular-nums">{data.outcomes[k]}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              {data.team ? (
                <Card title="Versus the team" hint={data.team.rank ? `Rank ${data.team.rank} of ${data.team.size}` : `${data.team.size} on the team`}>
                  <ul className="space-y-2 text-sm">
                    {TEAM_ROWS.map((k) => (
                      <li key={k} className="flex min-w-0 items-center justify-between gap-3">
                        <span className="min-w-0 truncate text-[#3A3E4A]">{data.kpis[k].label}</span>
                        <span className="shrink-0 tabular-nums">
                          <b className="font-semibold">{formatValue(data.kpis[k].value, KPI_KIND[k])}</b>
                          <span className="text-[#8A8F9C]"> · avg {formatValue(data.team?.average[k] ?? null, KPI_KIND[k])}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
