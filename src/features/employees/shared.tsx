"use client";

/** What the three employee screens share: the team data, small formatters and the avatar. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill, cn, initialsOf } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { listBranches, type BranchOption } from "@/features/contacts/api/contacts";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { ApiError } from "@/lib/api/auth";
import { listAllEmployees, logEvent, type Employee } from "@/lib/api/employees";
import { listRoles, type RoleSummary } from "@/lib/api/settings";
import { isHiddenFromViewer } from "@/lib/shared/roles";

/** A timed-out list load is retried automatically this many times, with a growing delay (3s, 6s, 9s). */
const MAX_TIMEOUT_RETRIES = 3;
const TIMEOUT_RETRY_BASE_MS = 3000;

/** "+919876543210" → "+91 98765 43210"; anything else is shown untouched. */
export const formatPhone = (phone: string | null | undefined) => {
  const match = phone?.match(/^\+91(\d{5})(\d{5})$/);
  return match ? `+91 ${match[1]} ${match[2]}` : (phone ?? "");
};
export const roleLabel = (role: string | null | undefined) => (role ?? "").replaceAll("_", " ");
export const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

const ROLE_TONES: Record<string, "brand" | "info" | "neutral" | "warning"> = { admin: "warning", manager: "brand", sales_executive: "info" };

export function RoleBadge({ role }: { role: string }) {
  return <StatusPill tone={ROLE_TONES[role] ?? "neutral"} dot={false} size="sm" className="capitalize">{roleLabel(role)}</StatusPill>;
}

export function Avatar({ employee, className }: { employee: Pick<Employee, "name" | "is_active">; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold", employee.is_active ? "bg-navy-900 text-white" : "bg-navy-100 text-navy-500", className)}>
      {initialsOf(employee.name)}
    </span>
  );
}

type TeamState =
  | { status: "loading" }
  | { status: "error"; error: ApiError }
  | { status: "ready"; all: Employee[]; roles: RoleSummary[]; branches: BranchOption[]; lookupError: string };

/**
 * The whole team with the role and branch lists. `employees` leaves out the accounts the viewer may not see
 * (admins always; managers too for a manager). `all` is unfiltered, for the "Reports to" choices.
 */
export function useTeam() {
  const { token, user } = useAuth();
  const isOnline = useOnlineStatus();
  const [state, setState] = useState<TeamState>({ status: "loading" });
  const [retries, setRetries] = useState(0);
  const viewerRole = user?.role;

  const load = useCallback(async (reason: string) => {
    if (!token) { setState({ status: "error", error: new ApiError("invalid_credentials", "Sign in to view your team.") }); return; }
    logEvent(`load triggered: ${reason}`, { online: navigator.onLine });
    setState((prev) => (prev.status === "ready" ? prev : { status: "loading" }));
    // Employees are required. Roles and branches only feed filters and forms, so one failing does not hide the team.
    const [people, roles, branches] = await Promise.allSettled([listAllEmployees(token), listRoles(token), listBranches(token)]);
    if (people.status === "rejected") {
      const error = people.reason instanceof ApiError ? people.reason : new ApiError("unknown", "Something went wrong. Please try again.");
      setState({ status: "error", error });
      return;
    }
    setState({
      status: "ready",
      all: people.value.employees,
      roles: roles.status === "fulfilled" ? roles.value.items : [],
      branches: branches.status === "fulfilled" ? branches.value : [],
      lookupError: roles.status === "rejected" || branches.status === "rejected" ? "Roles or branches couldn't be loaded. Refresh the page to try again." : "",
    });
    setRetries(0);
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load("page opened"), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Recover by itself when the connection returns, and retry a timed-out load a few times.
  const failure = state.status === "error" ? state.error.kind : null;
  useEffect(() => {
    if (!isOnline || (failure !== "offline" && failure !== "network")) return;
    const timer = window.setTimeout(() => void load("connection restored"), 0);
    return () => window.clearTimeout(timer);
  }, [isOnline, failure, load]);
  useEffect(() => {
    if (failure !== "timeout" || retries >= MAX_TIMEOUT_RETRIES) return;
    const timer = window.setTimeout(() => { setRetries((n) => n + 1); void load("timeout retry"); }, TIMEOUT_RETRY_BASE_MS * (retries + 1));
    return () => window.clearTimeout(timer);
  }, [failure, retries, load]);

  const all = state.status === "ready" ? state.all : undefined;
  const employees = useMemo(() => (all ?? []).filter((e) => !isHiddenFromViewer(viewerRole, e.role)), [all, viewerRole]);
  const branches = state.status === "ready" ? state.branches : [];

  return {
    token,
    viewer: user ? { id: user.id, role: user.role } : null,
    status: state.status,
    error: state.status === "error" ? state.error : null,
    lookupError: state.status === "ready" ? state.lookupError : "",
    all: all ?? [],
    employees,
    roles: state.status === "ready" ? state.roles : [],
    branches,
    /** employee.branch is the code; this is the name from Settings → Branches. */
    branchName: (code: string | null | undefined) => (code ? (branches.find((b) => b.code === code)?.name ?? code) : ""),
    reload: () => void load("Try again button"),
  };
}
