"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import { rangeLabel } from "@/features/reports/format";
import { usePerformance } from "./hooks/usePerformance";
import PerfToolbar, { type PerfTab } from "./components/PerfToolbar";
import KpiCards, { type Kpi } from "./components/KpiCards";
import Gauge from "./components/Gauge";
import Panel from "./components/Panel";
import Leaderboard from "./components/Leaderboard";
import PersonFocus from "./components/PersonFocus";
import { ActivityBars } from "./components/ActivityBreakdown";
import LeadFunnel from "./components/LeadFunnel";
import { SourceBars, TrendChart, PipelinePanel, WeekdayBars, StatTiles } from "./components/BusinessCharts";
import type { PerformanceData, PerformancePeriodKey } from "./api/types";

const PERIOD_OPTIONS = [
  { key: "today" as PerformancePeriodKey, label: "Today" },
  { key: "7d" as PerformancePeriodKey, label: "7 days" },
  { key: "30d" as PerformancePeriodKey, label: "This month" },
  { key: "this_quarter" as PerformancePeriodKey, label: "This quarter" },
  { key: "this_year" as PerformancePeriodKey, label: "This year" },
];

const pct = (value: number | null | undefined, digits = 0) => (value == null ? "—" : `${digits ? value.toFixed(digits) : Math.round(value)}%`);

const ICON = {
  trophy: <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />,
  signal: <path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01" />,
  clock: <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />,
  users: <path d="M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-2a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8" />,
  check: <path d="M20 6 9 17l-5-5" />,
  percent: <path d="M19 5 5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />,
  book: <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2V5zM8 7h6" />,
};

/** The Employee 360 page, opened on the same dates. */
const profileHref = (id: number, period: PerformancePeriodKey, custom: { from: string; to: string } | null) =>
  `/dashboard/employee-analytics/employee/${id}?${new URLSearchParams({ period, ...custom })}`;

export default function PerformanceView() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const head = isLeadHead(user);

  // Role gate: only admin and manager may access this page.
  useEffect(() => {
    if (user && !head) router.replace("/dashboard");
  }, [user, head, router]);

  const activeTab: PerfTab = searchParams.get("tab") === "business" ? "business" : "employee";

  function setTab(tab: PerfTab) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  const [period, setPeriod] = useState<PerformancePeriodKey>("30d");
  const [employeeId, setEmployeeId] = useState<number | null>(null);
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);
  const { data, loadedFor, isLoading, error, reload } = usePerformance(period, employeeId, custom);

  const pickPreset = (key: PerformancePeriodKey) => { setCustom(null); setPeriod(key); };
  // Clearing the dates goes back to the default view.
  const pickDates = (range: { from: string; to: string } | null) => { setCustom(range); setPeriod(range ? "custom" : "30d"); };


  if (!head) return null;

  // Until the picked person's figures arrive, the ones on screen are someone else's: show skeletons instead.
  const switching = loadedFor !== employeeId && !error;
  const loading = (isLoading && !data) || switching;
  const range = data ? rangeLabel(data.period.date_from, data.period.date_to) : "";

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Performance</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] shrink-0 flex-col gap-4 px-4 pb-8 pt-5 sm:px-7">
        <PerfToolbar tab={activeTab} onTab={setTab} periods={PERIOD_OPTIONS} period={period} onPeriod={pickPreset} busy={isLoading} onRefresh={() => void reload()} range={range} custom={custom} onCustom={pickDates} />

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42323] ring-1 ring-[#F5C2C2]">
            <span>{error.message}{data ? " Showing the last data that loaded." : ""}</span>
            <button type="button" onClick={() => void reload()} className="min-h-10 rounded-full bg-white px-4 font-semibold ring-1 ring-[#F5C2C2] hover:bg-[#FFF5F5]">Try again</button>
          </div>
        ) : null}

        {employeeId != null && activeTab === "employee" && !(data && !data.employee.team) ? (
          <PersonFocus employeeId={employeeId} rows={data?.employee.team ?? []} loading={switching || !data} periodLabel={range} profileHref={profileHref(employeeId, period, custom)} onClear={() => setEmployeeId(null)} />
        ) : null}

        <div role="tabpanel" id="panel-employee" aria-labelledby="tab-employee" hidden={activeTab !== "employee"} className="flex min-w-0 flex-col gap-4">
          <EmployeeTab data={data} loading={loading} employeeId={employeeId} onSelectEmployee={setEmployeeId} />
        </div>
        <div role="tabpanel" id="panel-business" aria-labelledby="tab-business" hidden={activeTab !== "business"} className="flex min-w-0 flex-col gap-4">
          <BusinessTab data={data} loading={loading} />
        </div>
      </div>
    </div>
  );
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// ── Employee tab ─────────────────────────────────────────────────────────────

function EmployeeTab({ data, loading, employeeId, onSelectEmployee }: { data: PerformanceData | null; loading: boolean; employeeId: number | null; onSelectEmployee: (id: number | null) => void }) {
  const k = data?.employee.kpis;
  const trend = data?.business.trend ?? [];
  const perDay = data?.business.trend_days_per_point ?? 1;
  const breakdown = data?.employee.activity_breakdown ?? [];
  const activities = sum(breakdown.map((item) => item.count));
  const top = [...breakdown].sort((a, b) => b.count - a.count).slice(0, 3);
  const TILE_COLORS = ["#0E7A4F", "#1565D8", "#B45309"];
  const team = data?.employee.team ?? null;
  const topPerson = team && employeeId == null ? [...team].sort((a, b) => b.converted - a.converted)[0] : null;

  const kpis: Kpi[] = [
    { label: "Conversions", value: String(k?.conversions ?? 0), sub: topPerson && topPerson.converted > 0 ? `Top: ${topPerson.name}` : "Leads converted", icon: ICON.trophy, tint: "#E7F5EE", tone: "#0E7A4F" },
    { label: "Calls logged", value: String(k?.calls ?? 0), sub: `${data?.employee.calls_connected ?? 0} connected`, icon: ICON.phone, tint: "#E6EEF9", tone: "#1565D8" },
    { label: "Connect rate", value: pct(k?.connect_rate), sub: "answered / dialled", icon: ICON.signal, tint: "#FEF0CE", tone: "#B45309" },
    { label: "Overdue follow-ups", value: String(k?.overdue_followups ?? 0), sub: "need action", icon: ICON.clock, tint: "#FDE2E6", tone: "#B4233F", pill: (k?.overdue_followups ?? 0) === 0 && !loading ? { text: "All clear", bg: "#DCF5E6", fg: "#157A44" } : undefined },
  ];

  return (
    <>
      <KpiCards items={kpis} loading={loading} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Activity trend" hint={perDay > 1 ? "Activities and calls by week" : "Activities and calls per day"} loading={loading} className="lg:col-span-2">
          <p className="font-['Sora',system-ui,sans-serif] text-[32px] font-bold leading-none tabular-nums text-[#1A1C21]">{sum(trend.map((d) => d.total))}<span className="ml-2 text-[13px] font-medium text-[#8A8F9C]">activities</span></p>
          <div className="mt-4"><TrendChart trend={trend} daysPerPoint={perDay} /></div>
          {top.length > 0 ? (
            <div className="mt-5"><StatTiles items={top.map((item, i) => ({ label: item.label, value: String(item.count), color: TILE_COLORS[i] }))} /></div>
          ) : null}
        </Panel>
        <Panel title="Busiest weekday" hint="Activities by day of the week" loading={loading}>
          <WeekdayBars trend={trend} daysPerPoint={perDay} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          {data?.employee.team ? (
            <Leaderboard rows={data.employee.team} selectedEmployee={employeeId} onSelectEmployee={onSelectEmployee} />
          ) : (
            !loading && <div className="rounded-[20px] border border-[#E6EBE8] bg-white px-5 py-8 text-center text-sm text-[#6B7080]">Team data is not available for your role.</div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Call connect rate" hint="Calls answered out of calls dialled" loading={loading}>
            <Gauge percent={k?.connect_rate ?? null} caption="answered / dialled" foot={`${data?.employee.calls_connected ?? 0} connected of ${data?.employee.calls_dialled ?? 0} dialled`} />
          </Panel>
          <Panel title="Activity mix" hint={`${activities} logged in this period`} loading={loading}>
            <ActivityBars items={breakdown} />
          </Panel>
        </div>
      </div>
    </>
  );
}

// ── Business tab ─────────────────────────────────────────────────────────────

function BusinessTab({ data, loading }: { data: PerformanceData | null; loading: boolean }) {
  const b = data?.business;
  const trend = b?.trend ?? [];
  const perDay = b?.trend_days_per_point ?? 1;
  const topSource = b?.sources.length ? [...b.sources].sort((x, y) => y.count - x.count)[0] : null;
  const leadsAndWon = b ? `${b.kpis.converted} of ${b.kpis.new_leads} leads converted` : "";

  const kpis: Kpi[] = [
    { label: "New leads", value: String(b?.kpis.new_leads ?? 0), sub: "created this period", icon: ICON.book, tint: "#E6EEF9", tone: "#1565D8" },
    { label: "Converted", value: String(b?.kpis.converted ?? 0), sub: "became customers", icon: ICON.check, tint: "#E7F5EE", tone: "#0E7A4F" },
    { label: "Conversion rate", value: pct(b?.kpis.conversion_rate, 1), sub: "counted by cohort", icon: ICON.percent, tint: "#FEF0CE", tone: "#B45309" },
    { label: "Total contacts", value: String(b?.kpis.total_contacts ?? 0), sub: "active accounts", icon: ICON.users, tint: "#DFF4F8", tone: "#0891B2" },
  ];

  return (
    <>
      <KpiCards items={kpis} loading={loading} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel title="Activity trend" hint={perDay > 1 ? "Activities and calls by week" : "Activities and calls per day"} loading={loading} className="lg:col-span-2">
          <p className="font-['Sora',system-ui,sans-serif] text-[32px] font-bold leading-none tabular-nums text-[#1A1C21]">{sum(trend.map((d) => d.total))}<span className="ml-2 text-[13px] font-medium text-[#8A8F9C]">activities</span></p>
          <div className="mt-4"><TrendChart trend={trend} daysPerPoint={perDay} /></div>
          <div className="mt-5">
            <StatTiles items={[
              { label: "Activities", value: String(sum(trend.map((d) => d.total))), color: "#B45309" },
              { label: "Calls", value: String(sum(trend.map((d) => d.calls))), color: "#1565D8" },
              { label: topSource ? `Top source · ${topSource.name}` : "Top source", value: topSource ? String(topSource.count) : "—", color: "#0E7A4F" },
            ]} />
          </div>
        </Panel>
        <Panel title="Conversion rate" hint="Share of new leads that converted" loading={loading}>
          <Gauge percent={b?.kpis.conversion_rate ?? null} caption="of new leads" foot={leadsAndWon} />
        </Panel>
      </div>

      <Panel title="Lead funnel" hint="Leads by their current status, as a share of all leads shown" loading={loading}>
        <LeadFunnel funnel={b?.funnel ?? []} />
      </Panel>

      <Panel title="Lead sources" hint="Where leads come from, and how many convert" loading={loading}>
        <SourceBars sources={b?.sources ?? []} />
      </Panel>

      <Panel title="Contact pipelines" hint="Contacts by type and current stage" loading={loading}>
        <PipelinePanel pipelines={b?.pipelines ?? []} />
      </Panel>
    </>
  );
}
