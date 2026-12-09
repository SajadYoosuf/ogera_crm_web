"use client";

/**
 * DashboardView — /dashboard. The server decides which of the four views the person gets and whose numbers
 * it holds; this page picks the dates (and, for admin and manager, one employee) and opens the activity and
 * follow-up forms the other pages already use.
 */

import { useRouter } from "next/navigation";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useEffect, useState, type ReactNode } from "react";
import DateRangePicker from "@/components/DateRangePicker";
import { istToday, shiftDate } from "@/components/DatePicker";
import NavbarUserSection from "@/components/NavbarUserSection";
import { SkeletonLines } from "@/components/Spinner";
import { useAuth } from "@/context/AuthContext";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import { TASKS_CHANGED_EVENT } from "@/features/tasks/hooks/useLeadTasks";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { ApiError } from "@/lib/api/auth";
import { isLeadHead } from "@/lib/shared/roles";
import type { DashboardPeriodKey, DashboardView as ViewKey, QueueItem } from "./api/dashboard";
import CompleteDialog from "./components/CompleteDialog";
import type { LogTarget } from "./components/Lists";
import { HeadView, SalesView, StaffView, TelecallerView, type ViewProps } from "./components/Views";
import { useDashboard } from "./hooks/useDashboard";

const TITLES: Record<ViewKey, string> = {
  head: "Team overview",
  sales: "Your sales today",
  telecaller: "Your calls today",
  staff: "Your work today",
};
const VIEWS: Record<ViewKey, (props: ViewProps) => ReactNode> = {
  head: HeadView, sales: SalesView, telecaller: TelecallerView, staff: StaffView,
};
const select = "!w-auto min-w-0 flex-1 sm:flex-none";

export default function DashboardView() {
  const { user, clearSession } = useAuth();
  const head = isLeadHead(user);
  const [period, setPeriod] = useState<DashboardPeriodKey>("30d");
  const [range, setRange] = useState({ from: "", to: "" });
  const [employee, setEmployee] = useState<number | null>(null);
  const [logging, setLogging] = useState<LogTarget | null>(null);
  const [completing, setCompleting] = useState<QueueItem | null>(null);

  const { data, isLoading, error, reload } = useDashboard({
    period, dateFrom: range.from, dateTo: range.to, assignedTo: head ? employee : null,
  });

  const online = useOnlineStatus();
  const router = useRouter();
  const signedOut = error instanceof ApiError && error.kind === "invalid_credentials";
  // Retrying helps with connection and server trouble, not with "you may not see this".
  const canRetry = !(error instanceof ApiError) || error.retryable;

  useEffect(() => {
    if (!signedOut) return;
    clearSession();
    router.push("/");
  }, [signedOut, clearSession, router]);

  useEffect(() => {
    const refresh = () => { void reload(); };
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [reload]);

  const today = istToday();
  const View = data ? VIEWS[data.view] : null;

  function saved() {
    setLogging(null);
    setCompleting(null);
    window.dispatchEvent(new Event(TASKS_CHANGED_EVENT));
    void reload();
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-semibold tracking-[-0.02em] text-navy-900 sm:text-2xl">Dashboard</h1>
            <p className="truncate text-[13px] text-navy-500">{data ? TITLES[data.view] : "Loading"}</p>
          </div>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
          <select aria-label="Dates" className={select} value={period} onChange={(e) => setPeriod(e.target.value as DashboardPeriodKey)}>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="custom">Custom dates</option>
          </select>
          {period === "custom" && (
            <DateRangePicker
              label="Range" from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })}
              className="w-full sm:w-72" clearable={false} defaultOpen={!range.from} emptyLabel="Choose dates"
              presets={[
                { label: "This month", from: `${today.slice(0, 7)}-01`, to: today },
                { label: "Last 90 days", from: shiftDate(today, -89), to: today },
              ]}
            />
          )}
          {head && (
            <select aria-label="Employee" className={select} value={employee ?? ""} onChange={(e) => setEmployee(e.target.value ? Number(e.target.value) : null)}>
              <option value="">All employees</option>
              {data?.employees?.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          )}
          <button type="button" onClick={() => void reload()} disabled={isLoading}
            className="inline-flex h-11 items-center gap-2 rounded-control border border-navy-200 bg-white px-3.5 !text-sm !font-medium text-navy-700 shadow-xs transition-colors hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-60 sm:h-10">
            {isLoading ? "Loading…" : "Refresh"}
          </button>
        </div>

        {!online && (
          <p role="status" className="rounded-card border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-600">
            You&apos;re offline. The dashboard will refresh when the connection returns.
          </p>
        )}

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">
            <span>{error.message}{data ? " The numbers below are from the last successful load." : ""}</span>
            {canRetry && <button type="button" onClick={() => void reload()} className="min-h-11 px-2 !font-semibold underline sm:min-h-0">Try again</button>}
          </div>
        )}

        {!data && !error && (
          <div className="rounded-card border border-navy-200/80 bg-white p-5 shadow-xs"><SkeletonLines lines={8} /></div>
        )}

        {data && View && (
          <div aria-busy={isLoading} className={`space-y-4 transition-opacity ${isLoading ? "opacity-60" : ""}`}>
            <View
              data={data}
              // The Tasks page's rule: the assignee, or admin and manager. Contact follow-ups are completed on the contact.
              canComplete={(item) => item.entity_type === "lead" && (head || item.assigned_to === user?.id)}
              onLog={setLogging}
              onComplete={setCompleting}
              onPickEmployee={(id) => { setEmployee(id); document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" }); }}
            />
          </div>
        )}
      </div>

      {logging?.entityType === "lead" && (
        <LeadActivityLogModal leadId={logging.entityId} leadName={logging.name} onSaved={saved} onCancel={() => setLogging(null)} />
      )}
      {logging?.entityType === "contact" && (
        <LeadActivityLogModal contactId={logging.entityId} contactName={logging.name} onSaved={saved} onCancel={() => setLogging(null)} />
      )}

      {completing && <CompleteDialog item={completing} onClose={saved} onChanged={saved} onCancel={() => setCompleting(null)} />}
    </div>
  );
}
