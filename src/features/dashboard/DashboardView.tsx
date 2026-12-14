"use client";

/**
 * DashboardView — /dashboard. The server decides which of the four views the person gets and whose numbers
 * it holds; this page picks the dates (and, for admin and manager, one employee) and opens the activity and
 * follow-up forms the other pages already use.
 */

import { useRouter } from "next/navigation";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useEffect, useState, type ReactNode } from "react";
import { istToday } from "@/components/DatePicker";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import { TASKS_CHANGED_EVENT } from "@/features/tasks/hooks/useLeadTasks";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { ApiError } from "@/lib/api/auth";
import { isLeadHead } from "@/lib/shared/roles";
import type { DashboardPeriodKey, DashboardView as ViewKey, QueueItem } from "./api/dashboard";
import CompleteDialog from "./components/CompleteDialog";
import DashboardSkeleton from "./components/DashboardSkeleton";
import Hero from "./components/Hero";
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

export default function DashboardView() {
  const { user, clearSession } = useAuth();
  const head = isLeadHead(user);
  const [period, setPeriod] = useState<DashboardPeriodKey>("30d");
  const [range, setRange] = useState({ from: "", to: "" });
  const [employee, setEmployee] = useState<number | null>(null);
  const [logging, setLogging] = useState<LogTarget | null>(null);
  const [completing, setCompleting] = useState<QueueItem | null>(null);

  const { data, isLoading, error, reload, updatedAt } = useDashboard({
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
    <div className="flex min-h-full shrink-0 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-[-0.02em] text-navy-900 sm:text-2xl">Dashboard</h1>
          </div>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <Hero
          name={user?.name ?? ""} subtitle={data ? TITLES[data.view] : "Dashboard"}
          head={head} data={data} isLoading={isLoading} today={today}
          period={period} onPeriod={setPeriod} range={range} onRange={setRange}
          employee={employee} onEmployee={setEmployee} onRefresh={() => void reload()} updatedAt={updatedAt}
        />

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

        {!data && !error && <DashboardSkeleton head={head} />}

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
