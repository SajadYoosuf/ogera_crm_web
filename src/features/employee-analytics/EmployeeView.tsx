"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import NavbarUserSection from "@/components/NavbarUserSection";
import PeriodBar from "@/components/analytics/PeriodBar";
import SectionNav from "./SectionNav";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { formatDate } from "@/lib/shared/format";
import { getActivity, getPipeline, getSales, getSummary, getWorkforce } from "./api/employeeAnalytics";
import { useApi } from "./hooks/useApi";
import { useUrlState } from "./hooks/useUrlState";
import { timeAgo } from "./kpi";
import { PulseRibbon } from "./components/charts";
import RecordsDrawer from "./components/RecordsDrawer";
import DownloadReview from "./components/ReviewReport";
import { Avatar, Banner, FlagPill, Note, Skeleton } from "./components/ui";
import ActivityTab from "./tabs/ActivityTab";
import PipelineTab from "./tabs/PipelineTab";
import SalesTab from "./tabs/SalesTab";
import SummaryTab from "./tabs/SummaryTab";
import WorkforceTab from "./tabs/WorkforceTab";

const TABS = [
  { key: "summary", label: "Scorecard" },
  { key: "activity", label: "Activity" },
  { key: "pipeline", label: "Leads and pipeline" },
  { key: "sales", label: "Sales and quotes" },
  { key: "workforce", label: "Attendance and field" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

/** Employee 360. employeeId comes from the URL, or from the signed-in user on "My analytics". */
export default function EmployeeView({ employeeId, self = false }: { employeeId: number; self?: boolean }) {
  const { user } = useAuth();
  const head = isLeadHead(user);
  const { period, setPeriod, get, set } = useUrlState();
  const tab = (TABS.find((t) => t.key === get("tab"))?.key ?? "summary") as TabKey;
  const [drill, setDrill] = useState<{ kind: string; label: string } | null>(null);
  const onDrill = useCallback((kind: string, label: string) => setDrill({ kind, label }), []);
  const pkey = `${employeeId}|${period.period}|${period.from ?? ""}|${period.to ?? ""}`;

  const summary = useApi(`s|${pkey}`, (t) => getSummary(t, employeeId, period));
  const activity = useApi(`a|${pkey}`, tab === "activity" ? (t) => getActivity(t, employeeId, period) : null);
  const pipeline = useApi(`p|${pkey}`, tab === "pipeline" ? (t) => getPipeline(t, employeeId, period) : null);
  const sales = useApi(`v|${pkey}`, tab === "sales" ? (t) => getSales(t, employeeId, period) : null);
  const workforce = useApi(`w|${pkey}`, tab === "workforce" ? (t) => getWorkforce(t, employeeId, period) : null);
  const current = { summary, activity, pipeline, sales, workforce }[tab];
  const s = summary.data;
  const busy = summary.loading || current.loading;
  const reloadAll = () => { summary.reload(); current.reload(); };

  return (
    <div className="relative flex flex-1 flex-col bg-[#F3F6F4]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}><h1 className="truncate text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">{self ? "My analytics" : "Employee 360"}</h1></div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>
      <SectionNav />

      <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-4 px-4 pb-10 pt-5 sm:px-7">
        {head && !self ? <Link href="/dashboard/employee-analytics" className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-[#0E4D3A] hover:underline">← Back to the team</Link> : null}

        {summary.error && !s ? <Banner message={summary.error} retryable={summary.retryable} onRetry={summary.reload} stale={false} /> : null}
        {!s && summary.loading ? <Skeleton rows={5} /> : null}

        {s ? (
          <section aria-label="Employee profile" className="min-w-0 rounded-[20px] border border-[#E6EBE8] bg-white p-4 sm:p-5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3">
              <Avatar name={s.employee.name} size={52} />
              <div className="min-w-0 flex-1 basis-[180px]">
                <h2 className="break-words font-['Sora',system-ui,sans-serif] text-[18px] font-bold text-[#1A1C21]">{s.employee.name}</h2>
                <p className="break-words text-[13px] text-[#6B7080]">
                  {[s.employee.role_name, s.employee.branch, s.employee.manager ? `Reports to ${s.employee.manager}` : null, s.employee.joined ? `Joined ${formatDate(s.employee.joined)}` : null].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="text-[13px] text-[#6B7080]">Last activity <b className="font-semibold text-[#1A1C21]">{timeAgo(s.employee.last_activity_at)}</b></p>
              <DownloadReview data={s} author={user?.name ?? "the CRM"} head={head && !self} disabled={summary.loading} />
            </div>
            <div className="mt-4"><PulseRibbon values={s.pulse} label={`Activity in the last ${s.pulse_days} days`} /></div>
            {s.flags.length > 0 ? <ul className="mt-4 flex flex-wrap gap-2" aria-label="Flags">{s.flags.slice(0, 4).map((f) => <li key={f.code} className="min-w-0 max-w-full"><FlagPill flag={f} /></li>)}</ul> : null}
          </section>
        ) : null}

        <PeriodBar value={period} onChange={setPeriod} busy={busy} onRefresh={reloadAll} />
        {s ? <p className="text-xs text-[#6B7080]">{formatDate(s.period.date_from)} – {formatDate(s.period.date_to)}, compared with {formatDate(s.previous_period.date_from)} – {formatDate(s.previous_period.date_to)}</p> : null}

        <div role="tablist" aria-label="Employee analytics sections" className="crm-segment">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" id={`tab-${t.key}`} aria-selected={tab === t.key} aria-controls="panel" onClick={() => set("tab", t.key === "summary" ? null : t.key)}
              className="crm-segment-item">
              {t.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} className="min-w-0">
          {tab !== "summary" && current.error ? <Banner message={current.error} retryable={current.retryable} onRetry={current.reload} stale={!!current.data} /> : null}
          {tab !== "summary" && !current.data && current.loading ? <Skeleton rows={4} /> : null}
          {tab === "summary" && s ? <SummaryTab data={s} head={head && !self} onDrill={onDrill} /> : null}
          {tab === "activity" && activity.data ? <ActivityTab data={activity.data} onDrill={onDrill} /> : null}
          {tab === "pipeline" && pipeline.data ? <PipelineTab data={pipeline.data} onDrill={onDrill} /> : null}
          {tab === "sales" && sales.data ? <SalesTab data={sales.data} onDrill={onDrill} /> : null}
          {tab === "workforce" && workforce.data ? <WorkforceTab data={workforce.data} /> : null}
          {tab === "summary" && !s && !summary.loading && !summary.error ? <Note>No data.</Note> : null}
        </div>
      </div>
      {drill ? <RecordsDrawer employeeId={employeeId} kind={drill.kind} label={drill.label} period={period} onClose={() => setDrill(null)} /> : null}
    </div>
  );
}
