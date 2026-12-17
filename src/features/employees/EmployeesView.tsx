"use client";

/**
 * /dashboard/employees — the team roster. Each row opens the person's own page.
 * Search, filters and page are kept in the URL (with replaceState, so typing adds no history entries).
 */

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Download, Plus } from "lucide-react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { DropdownMenu, EmptyState, Button, Input, SegmentedControl, SelectMenu, Skeleton, StatusPill, UiIcon, buttonClass, cn } from "@/components/ui";
import { Pager } from "@/components/ui/Pager";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { isHiddenFromViewer } from "@/lib/shared/roles";
import { downloadCsv, downloadXls } from "./exporters";
import { Avatar, RoleBadge, formatPhone, roleLabel, useTeam } from "./shared";
import { TeamError } from "./TeamError";

const PAGE_SIZE = 20;
const CARD = "rounded-card border border-navy-200/70 bg-white shadow-card";
const COLS = "lg:grid lg:grid-cols-[minmax(0,1.6fr)_10rem_minmax(0,0.8fr)_minmax(0,1fr)_9.5rem_1rem] lg:items-center lg:gap-4";
/** SelectMenu cannot hold "" as an item, so "no filter" is this value. */
const ANY = "any";

type Status = "all" | "active" | "inactive";

export default function EmployeesView() {
  const params = useSearchParams();
  const team = useTeam();
  const isOnline = useOnlineStatus();
  const { employees, viewer, branchName } = team;
  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const [role, setRole] = useState(() => params.get("role") || ANY);
  const [branch, setBranch] = useState(() => params.get("branch") || ANY);
  const [status, setStatus] = useState<Status>(() => (params.get("status") === "active" ? "active" : params.get("status") === "inactive" ? "inactive" : "all"));
  const [page, setPage] = useState(() => Math.max(1, Number(params.get("page")) || 1));

  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set("q", search.trim());
    if (role !== ANY) next.set("role", role);
    if (branch !== ANY) next.set("branch", branch);
    if (status !== "all") next.set("status", status);
    if (page > 1) next.set("page", String(page));
    const query = next.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [search, role, branch, status, page]);

  const term = search.trim().toLowerCase();
  // Everything but the status tab, so each tab's count says what choosing it would show.
  const matching = employees.filter((e) =>
    (role === ANY || e.role === role) &&
    (branch === ANY || e.branch === branch) &&
    (!term || [e.name, e.email, e.phone ?? "", roleLabel(e.role), branchName(e.branch)].some((field) => field.toLowerCase().includes(term))));
  const activeCount = matching.filter((e) => e.is_active).length;
  const rows = status === "all" ? matching : matching.filter((e) => e.is_active === (status === "active"));
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / PAGE_SIZE)));
  const pageRows = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const nameOf = (id: number | null | undefined) => (id ? employees.find((e) => e.id === id)?.name : undefined);
  const ready = team.status === "ready";

  const reset = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  const clear = () => { setSearch(""); setRole(ANY); setBranch(ANY); setStatus("all"); setPage(1); };
  const tab = (value: Status, label: string, count: number) => ({
    value,
    label: (
      <span className="inline-flex items-center gap-1.5">
        {label}
        {ready && <span className="rounded-full bg-navy-100 px-1.5 text-xs tabular-nums text-navy-600">{count}</span>}
      </span>
    ),
  });
  const addLink = (
    <Link href="/dashboard/employees/new" className={buttonClass("primary", "md", "max-sm:w-full")}>
      <Plus className="size-4" aria-hidden="true" /> Add employee
    </Link>
  );

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Employees</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <Input aria-label="Search employees" type="search" value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Name, email or phone" leading={<UiIcon name="search" className="size-4" />} wrapperClassName="w-full xl:max-w-sm xl:flex-1" />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 xl:ml-auto">
            <div className="col-span-2 sm:col-auto"><SegmentedControl label="Status" value={status} onValueChange={(v) => reset(setStatus)(v as Status)} options={[tab("all", "All", matching.length), tab("active", "Active", activeCount), tab("inactive", "Inactive", matching.length - activeCount)]} /></div>
            <SelectMenu aria-label="Role" value={role} onValueChange={reset(setRole)} wrapperClassName="w-full sm:w-44" options={[{ value: ANY, label: "All roles" }, ...team.roles.filter((r) => !isHiddenFromViewer(viewer?.role, r.slug)).map((r) => ({ value: r.slug, label: r.name }))]} />
            <SelectMenu aria-label="Branch" value={branch} onValueChange={reset(setBranch)} wrapperClassName="w-full sm:w-44" options={[{ value: ANY, label: "All branches" }, ...team.branches.map((b) => ({ value: b.code, label: b.name }))]} />
            <DropdownMenu
              label="Export"
              trigger={<Button className="max-sm:w-full" leadingIcon={<Download className="size-4" aria-hidden="true" />} disabled={!ready || rows.length === 0}>Export</Button>}
              items={[
                { key: "csv", label: "CSV", onSelect: () => downloadCsv(rows, branchName) },
                { key: "xls", label: "Excel (.xls)", onSelect: () => downloadXls(rows, branchName) },
              ]}
            />
            {addLink}
          </div>
        </div>

        {!isOnline && ready && <p role="status" className="rounded-control border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-600">You’re offline. Showing the last loaded list.</p>}
        {team.lookupError && <p role="status" className="rounded-control border border-warning-200 bg-warning-50 px-4 py-2.5 text-sm text-warning-600">{team.lookupError}</p>}

        {team.status === "loading" ? (
          <div aria-busy="true" aria-label="Loading employees" className={cn(CARD, "divide-y divide-navy-100")}>
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="flex items-center gap-4 px-5 py-3.5"><Skeleton className="size-10 rounded-full" /><Skeleton className="h-4 w-44" /><Skeleton className="ml-auto h-4 w-24" /></div>)}
          </div>
        ) : team.error ? (
          <TeamError error={team.error} onRetry={team.reload} />
        ) : rows.length === 0 ? (
          <div className={CARD}>
            <EmptyState
              icon="inbox"
              title={employees.length === 0 ? "No employees yet" : "No one matches"}
              description={employees.length === 0 ? "Add your first team member to get started." : "Try another search or filter."}
              action={employees.length === 0 ? addLink : <Button onClick={clear}>Clear filters</Button>}
            />
          </div>
        ) : (
          <section aria-label="Employee list" className={cn(CARD, "overflow-hidden")}>
            <div aria-hidden="true" className={cn("hidden border-b border-navy-100 bg-navy-50/70 px-5 py-2.5 text-[13px] font-medium text-navy-500", COLS)}>
              <span>Name</span><span>Role</span><span>Branch</span><span>Reports to</span><span>Phone</span><span />
            </div>
            <ul className="m-0 list-none divide-y divide-navy-100 p-0">
              {pageRows.map((employee) => (
                <li key={employee.id}>
                  <Link href={`/dashboard/employees/${employee.id}`} className={cn("group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/40 sm:px-5", COLS)}>
                    <div className="flex min-w-0 basis-full items-center gap-3 lg:basis-auto">
                      <Avatar employee={employee} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2">
                          <span className={cn("truncate text-sm font-semibold", employee.is_active ? "text-navy-900" : "text-navy-500")}>{employee.name}</span>
                          {employee.id === viewer?.id && <StatusPill tone="brand" dot={false} size="sm">You</StatusPill>}
                          {!employee.is_active && <StatusPill tone="neutral" size="sm">Inactive</StatusPill>}
                        </p>
                        <p className="truncate text-xs text-navy-500">{employee.email}</p>
                      </div>
                    </div>
                    <div><RoleBadge role={employee.role} /></div>
                    <p className="truncate text-sm text-navy-700">{branchName(employee.branch) || <span className="hidden text-navy-300 lg:inline">—</span>}</p>
                    <p className="hidden truncate text-sm text-navy-700 lg:block">{nameOf(employee.manager_id) ?? <span className="text-navy-300">—</span>}</p>
                    <p className="text-sm tabular-nums text-navy-700">{formatPhone(employee.phone) || <span className="hidden text-navy-300 lg:inline">—</span>}</p>
                    <UiIcon name="chevron" className="hidden size-4 -rotate-90 text-navy-300 group-hover:text-brand-700 lg:block" />
                  </Link>
                </li>
              ))}
            </ul>
            <Pager page={current} pageSize={PAGE_SIZE} total={rows.length} noun="employees" onPage={setPage} label="Employees pagination" />
          </section>
        )}
      </main>
    </div>
  );
}
