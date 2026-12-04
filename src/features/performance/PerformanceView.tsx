"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import PeriodSelector from "@/components/PeriodSelector";
import { usePerformance } from "./hooks/usePerformance";
import { KpiStrip } from "./components/KpiStrip";
import Leaderboard from "./components/Leaderboard";
import { ActivityBars, CallMeter } from "./components/ActivityBreakdown";
import { FunnelChart, SourceBars, TrendChart, PipelinePanel } from "./components/BusinessCharts";
import type { PerformancePeriodKey } from "./api/types";

type TabKey = "employee" | "business";

const PERIOD_OPTIONS = [
  { key: "today" as PerformancePeriodKey, label: "Today" },
  { key: "7d" as PerformancePeriodKey, label: "7 days" },
  { key: "30d" as PerformancePeriodKey, label: "This month" },
  { key: "this_quarter" as PerformancePeriodKey, label: "This quarter" },
  { key: "this_year" as PerformancePeriodKey, label: "This year" },
];

export default function PerformanceView() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const head = isLeadHead(user);

  // Role gate: only admin and manager may access this page.
  useEffect(() => {
    if (user && !head) router.replace("/dashboard");
  }, [user, head, router]);

  const rawTab = searchParams.get("tab");
  const activeTab: TabKey = rawTab === "business" ? "business" : "employee";

  function setTab(tab: TabKey) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  const [period, setPeriod] = useState<PerformancePeriodKey>("30d");
  const [employeeId, setEmployeeId] = useState<number | null>(null);

  const { data, isLoading, error, reload } = usePerformance(period, employeeId);

  const handlePeriodChange = useCallback((key: PerformancePeriodKey) => {
    setPeriod(key);
  }, []);

  if (!head) return null;

  return (
    <div className="flex min-h-full flex-col bg-[#F4FBF7]">
      {/* Top bar */}
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">
            Performance
          </h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      {/* Tab bar + period selector */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#E7E7EA] bg-white px-4 sm:px-7">
        <div className="flex" role="tablist" aria-label="Performance views">
          {(["employee", "business"] as TabKey[]).map((tab) => (
            <button
              key={tab}
              role="tab"
              type="button"
              onClick={() => setTab(tab)}
              aria-selected={activeTab === tab}
              aria-controls={`panel-${tab}`}
              id={`tab-${tab}`}
              className={`relative px-4 py-3.5 text-[13px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0E4D3A] ${
                activeTab === tab
                  ? "text-[#0E7A4F] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:rounded-t-[2px] after:bg-[#0E7A4F] after:content-['']"
                  : "text-[#8A8F9C] hover:text-[#4B5060]"
              }`}
            >
              {tab === "employee" ? "Employee Performance" : "Business Performance"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 py-2">
          <PeriodSelector
            options={PERIOD_OPTIONS}
            value={period}
            onChange={handlePeriodChange}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => void reload()}
            disabled={isLoading}
            className="rounded-lg border border-[#DEE1E5] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5] disabled:opacity-60"
          >
            {isLoading ? "Loading…" : "Refresh"}
          </button>
        </div>
      </div>

      {/* Content area */}
      <div className="min-w-0 p-4 sm:px-7 sm:py-6">
        {error && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-[#FDECEC] px-4 py-3 text-sm text-[#B42323]"
          >
            <span>{error.message}{data ? " Showing last successful data." : ""}</span>
            <button
              type="button"
              onClick={() => void reload()}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Employee Performance Tab */}
        <div
          role="tabpanel"
          id="panel-employee"
          aria-labelledby="tab-employee"
          hidden={activeTab !== "employee"}
        >
          <EmployeeTab data={data} isLoading={isLoading} employeeId={employeeId} onSelectEmployee={setEmployeeId} />
        </div>

        {/* Business Performance Tab */}
        <div
          role="tabpanel"
          id="panel-business"
          aria-labelledby="tab-business"
          hidden={activeTab !== "business"}
        >
          <BusinessTab data={data} isLoading={isLoading} />
        </div>
      </div>
    </div>
  );
}

// ── Employee tab ─────────────────────────────────────────────────────────────

interface EmployeeTabProps {
  data: ReturnType<typeof usePerformance>["data"];
  isLoading: boolean;
  employeeId: number | null;
  onSelectEmployee: (id: number | null) => void;
}

function EmployeeTab({ data, isLoading, employeeId, onSelectEmployee }: EmployeeTabProps) {
  const kpis = data?.employee.kpis;
  const rateText = kpis?.connect_rate !== null && kpis?.connect_rate !== undefined
    ? `${Math.round(kpis.connect_rate)}%`
    : "—";

  return (
    <>
      <KpiStrip
        loading={isLoading && !data}
        cells={[
          {
            label: "Total conversions",
            value: kpis?.conversions ?? 0,
            delta: { text: "", direction: "neutral" },
            sub: "this period",
            accentColor: "#0E7A4F",
          },
          {
            label: "Calls logged",
            value: kpis?.calls ?? 0,
            accentColor: "#1565D8",
          },
          {
            label: "Avg connect rate",
            value: rateText,
            sub: "answered / dialled",
            accentColor: "#B45309",
          },
          {
            label: "Overdue follow-ups",
            value: kpis?.overdue_followups ?? 0,
            sub: "need action",
            accentColor: "#B42323",
          },
        ]}
      />

      {data?.employee.team ? (
        <Leaderboard
          rows={data.employee.team}
          selectedEmployee={employeeId}
          onSelectEmployee={onSelectEmployee}
        />
      ) : (
        !isLoading && (
          <div className="mb-5 overflow-hidden rounded-xl border border-[#E5E7EA] bg-white px-5 py-8 text-center">
            <p className="text-sm text-[#8A8F9C]">Team data is not available for your role.</p>
          </div>
        )
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Activity breakdown */}
        <div className="overflow-hidden rounded-xl border border-[#E5E7EA] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EA] px-5 py-3.5">
            <h2 className="font-['Sora',system-ui,sans-serif] text-[13px] font-bold text-[#0E4D3A]">
              Activity breakdown
            </h2>
            <span className="text-[11px] text-[#8A8F9C]">All employees · this period</span>
          </div>
          <div className="p-5">
            {isLoading && !data ? (
              <div className="animate-pulse space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="h-3 w-20 rounded bg-[#F0F0F3]" />
                    <div className="h-[7px] flex-1 rounded-full bg-[#F0F0F3]" />
                    <div className="h-3 w-6 rounded bg-[#F0F0F3]" />
                  </div>
                ))}
              </div>
            ) : (
              <ActivityBars items={data?.employee.activity_breakdown ?? []} />
            )}
          </div>
        </div>

        {/* Call performance meter */}
        <div className="overflow-hidden rounded-xl border border-[#E5E7EA] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EA] px-5 py-3.5">
            <h2 className="font-['Sora',system-ui,sans-serif] text-[13px] font-bold text-[#0E4D3A]">
              Call performance
            </h2>
            <span className="text-[11px] text-[#8A8F9C]">Team average</span>
          </div>
          <div className="p-5">
            {isLoading && !data ? (
              <div className="animate-pulse flex flex-col items-center gap-3">
                <div className="h-16 w-28 rounded bg-[#F0F0F3]" />
                <div className="h-6 w-16 rounded bg-[#F0F0F3]" />
              </div>
            ) : (
              <CallMeter
                connectRate={data?.employee.kpis.connect_rate ?? null}
                dialled={data?.employee.calls_dialled ?? 0}
                connected={data?.employee.calls_connected ?? 0}
                conversions={data?.employee.kpis.conversions ?? 0}
                overdue={data?.employee.kpis.overdue_followups ?? 0}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Business tab ─────────────────────────────────────────────────────────────

interface BusinessTabProps {
  data: ReturnType<typeof usePerformance>["data"];
  isLoading: boolean;
}

function BusinessTab({ data, isLoading }: BusinessTabProps) {
  const kpis = data?.business.kpis;
  const convRateText =
    kpis?.conversion_rate !== null && kpis?.conversion_rate !== undefined
      ? `${kpis.conversion_rate.toFixed(1)}%`
      : "—";

  return (
    <>
      <KpiStrip
        loading={isLoading && !data}
        cells={[
          {
            label: "New leads",
            value: kpis?.new_leads ?? 0,
            accentColor: "#1565D8",
          },
          {
            label: "Converted",
            value: kpis?.converted ?? 0,
            accentColor: "#0E7A4F",
          },
          {
            label: "Conversion rate",
            value: convRateText,
            sub: "cohort-based",
            accentColor: "#B45309",
          },
          {
            label: "Total contacts",
            value: kpis?.total_contacts ?? 0,
            sub: "active accounts",
            accentColor: "#0891B2",
          },
        ]}
      />

      {/* Funnel + Sources */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-[2fr_3fr]">
        <Panel title="Lead funnel" hint="By current status" loading={isLoading && !data}>
          <FunnelChart funnel={data?.business.funnel ?? []} />
        </Panel>
        <Panel title="Lead source breakdown" hint="Volume vs conversion rate" loading={isLoading && !data}>
          <SourceBars sources={data?.business.sources ?? []} />
        </Panel>
      </div>

      {/* Trend + Pipelines */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Activity trend" hint="Last 30 days" loading={isLoading && !data}>
          <TrendChart
            trend={data?.business.trend ?? []}
            daysPerPoint={data?.business.trend_days_per_point ?? 1}
          />
        </Panel>
        <Panel title="Contact pipelines" hint="By contact type · current stage" loading={isLoading && !data}>
          <PipelinePanel pipelines={data?.business.pipelines ?? []} />
        </Panel>
      </div>
    </>
  );
}

// ── Shared panel wrapper ──────────────────────────────────────────────────────

function Panel({
  title,
  hint,
  loading,
  children,
}: {
  title: string;
  hint?: string;
  loading: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E7EA] bg-white">
      <div className="flex items-center justify-between border-b border-[#E5E7EA] px-5 py-3.5">
        <h2 className="font-['Sora',system-ui,sans-serif] text-[13px] font-bold text-[#0E4D3A]">{title}</h2>
        {hint && <span className="text-[11px] text-[#8A8F9C]">{hint}</span>}
      </div>
      <div className="p-5">
        {loading ? (
          <div className="animate-pulse space-y-2">
            <div className="h-3 w-3/4 rounded bg-[#F0F0F3]" />
            <div className="h-3 w-1/2 rounded bg-[#F0F0F3]" />
            <div className="h-3 w-2/3 rounded bg-[#F0F0F3]" />
            <div className="h-3 w-5/6 rounded bg-[#F0F0F3]" />
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
