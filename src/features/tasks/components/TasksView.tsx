"use client";

/**
 * /dashboard/tasks: every follow-up in one place.
 *
 *   Summary   Overdue, Today, Upcoming and Completed. Each tile is also the group filter (?tab=).
 *   Toolbar   Search, due date, and a Filter panel (type, priority, status, contact type, employee).
 *             Every filter lives in the URL, so a filtered view survives refresh and can be shared.
 *   List      Table on desktop, cards on phones. Overdue rows carry a red edge.
 *   Opening   Clicking a task opens its lead or contact on the Follow-ups tab, like the other record pages.
 *             The ⋯ menu keeps the quick actions: reschedule, reassign, delete.
 */

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlarmClock, CalendarClock, CalendarDays, CheckCheck, Eye, Trash2, UserRoundPlus, type LucideIcon } from "lucide-react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import type { FilterGroup } from "@/components/FilterPanel";
import { Button, Card, DateField, EmptyState, ErrorState, Input, Modal, SUMMARY_GRID, Skeleton, SummarySkeleton, SummaryTile, SummaryTileButton, toast, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon, type MenuItem, type StatusTone, Select } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listAllEmployees } from "@/lib/api/employees";
import {
  ACTIVITY_TYPE_FALLBACK,
  updateInteraction,
  type InteractionStatus,
  type LeadTask,
  type LeadTaskBucket,
  type TaskContactType,
} from "@/lib/api/interactions";
import { isLeadHead } from "@/lib/shared/roles";
import {
  FollowupCard,
  TASK_STATUS_FALLBACK,
  formatDate,
  formatTime,
  overdueMinutes,
  overdueText,
} from "@/features/leads/components/FollowupCard";
import LeadTaskActions, { type TaskActionMode } from "@/features/leads/components/LeadTaskActions";
import ContactsFilterMenu from "@/features/contacts/components/ContactsFilterMenu";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import { useLeadTasks, type TaskFilters } from "../hooks/useLeadTasks";
import { staticOptions, useEnumOptions } from "@/hooks/useEnumOptions";

// ── Constants ─────────────────────────────────────────────────────────────────

const BUCKETS: { key: LeadTaskBucket; label: string; emptyMsg: string; hint: string; icon: typeof AlarmClock }[] = [
  { key: "overdue", label: "Overdue", emptyMsg: "No overdue follow-ups. Nice work.", hint: "Past due and not done", icon: AlarmClock },
  { key: "today", label: "Today", emptyMsg: "Nothing due today.", hint: "Due before midnight", icon: CalendarDays },
  { key: "upcoming", label: "Upcoming", emptyMsg: "No upcoming follow-ups scheduled.", hint: "Scheduled for later", icon: CalendarClock },
  { key: "completed", label: "Completed", emptyMsg: "No completed follow-ups yet.", hint: "Done", icon: CheckCheck },
];

const isBucket = (v: string | null): v is LeadTaskBucket => BUCKETS.some((b) => b.key === v);

const CONTACT_TYPE_OPTIONS: { value: TaskContactType; label: string }[] = [
  { value: "consumer", label: "Consumer" },
  { value: "partner", label: "Partner" },
  { value: "lead", label: "Leads" },
];
const isContactType = (v: string | null): v is TaskContactType => CONTACT_TYPE_OPTIONS.some((o) => o.value === v);
const isIsoDate = (v: string | null): v is string => v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v);

const PRIORITY_FALLBACK = staticOptions([
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
]);

const FALLBACK_TYPES = staticOptions(ACTIVITY_TYPE_FALLBACK);
const PRIORITY_TONE: Record<string, StatusTone> = { high: "danger", medium: "warning", low: "success" };
/** The toolbar's panel filters; their URL names match their keys. */
const PANEL_KEYS = ["type", "priority", "status", "contact", "assignee"] as const;

const n = (value: number) => value.toLocaleString("en-IN");

type Employee = { id: number; name: string };
type Detail = { task: LeadTask; mode: TaskActionMode };

// ── Sub-components ────────────────────────────────────────────────────────────

/**
 * The status pill. Its colour must beat the dropdown's base look, so the classes are written out in full with
 * "!" (Tailwind only generates classes it can see as whole words in the source).
 */
const PILL_BASE = "!h-7 !min-h-0 !w-auto !rounded-full !border-0 !py-0 !pl-3 !pr-7 !text-xs !font-medium !shadow-none";
const PILL_COLOR: Record<string, string> = {
  gray: "!bg-navy-100 !text-navy-600",
  blue: "!bg-info-50 !text-info-600",
  teal: "!bg-brand-50 !text-brand-700",
  green: "!bg-success-50 !text-success-600",
  amber: "!bg-warning-50 !text-warning-600",
  red: "!bg-danger-50 !text-danger-600",
  purple: "!bg-purple-50 !text-purple-700",
};

function StatusSelect({ task, editable, onChange }: {
  task: LeadTask;
  editable: boolean;
  onChange: (status: InteractionStatus) => void;
}) {
  const { options } = useEnumOptions("task_status", TASK_STATUS_FALLBACK);
  const { settings } = useFollowupSettings();
  const color = settings.status_colors[task.status as keyof typeof settings.status_colors] ?? "gray";
  const locked = !editable || task.status === "completed";
  return (
    <Select
      aria-label="Task status"
      value={task.status}
      disabled={locked}
      onChange={(e) => onChange(e.target.value as InteractionStatus)}
      wrapperClassName="w-auto"
      className={`${PILL_BASE} ${PILL_COLOR[color] ?? PILL_COLOR.gray}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </Select>
  );
}

function TaskDetailModal({
  detail,
  employees,
  onClose,
  onChanged,
}: {
  detail: Detail;
  employees: Employee[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { task, mode } = detail;
  return (
    <Modal open onClose={onClose} size="md" title={task.lead_name} description={task.lead_phone ?? undefined}>
      <ul className="m-0 list-none p-0">
        <FollowupCard task={task}>
          {mode !== "idle" && (
            <LeadTaskActions
              task={task}
              leadId={task.entity_id}
              leadName={task.lead_name}
              employees={employees}
              initialMode={mode}
              onCancel={onClose}
              onChanged={onChanged}
            />
          )}
        </FollowupCard>
      </ul>
    </Modal>
  );
}

function TaskCardsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading tasks" className="space-y-2.5 p-3">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
    </div>
  );
}

// ── Main view ─────────────────────────────────────────────────────────────────

function TasksPage() {
  const { token, user } = useAuth();
  const head = isLeadHead(user);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Filters are read from the URL, so a filtered view survives refresh and can be shared.
  const filters: TaskFilters = {
    bucket: isBucket(params.get("tab")) ? (params.get("tab") as LeadTaskBucket) : "today",
    assignedTo: head && params.get("assignee") ? Number(params.get("assignee")) : null,
    dueDate: isIsoDate(params.get("date")) ? params.get("date")! : "",
    activityType: params.get("type") ?? "",
    priority: params.get("priority") ?? "",
    status: params.get("status") ?? "",
    contactType: isContactType(params.get("contact")) ? (params.get("contact") as TaskContactType) : "",
  };
  const { bucket } = filters;

  const [search, setSearch] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [statusError, setStatusError] = useState("");

  const { settings } = useFollowupSettings();

  const { labelOf: activityLabel, options: activityOptions } = useEnumOptions("activity_type", FALLBACK_TYPES);
  const { labelOf: priorityLabel, options: priorityOptions } = useEnumOptions("task_priority", PRIORITY_FALLBACK);
  const { options: statusOptions } = useEnumOptions("task_status", TASK_STATUS_FALLBACK);

  const { items, summary, total, isLoading, isLoadingMore, error, reload, loadMore, hasMore } =
    useLeadTasks(filters, search);

  useEffect(() => {
    if (!token || !head) return;
    let cancelled = false;
    listAllEmployees(token)
      .then(({ employees: list }) => {
        if (!cancelled)
          setEmployees(list.filter((e) => e.is_active !== false).map((e) => ({ id: e.id, name: e.name })));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token, head]);

  /** Set or clear URL params (null removes one) and keep the rest. */
  function setParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  /** Clears search, the date and every panel filter, but keeps the chosen tile (Overdue, Today, ...). */
  function clearFilters() {
    setSearch("");
    setParams({ date: null, assignee: null, type: null, priority: null, status: null, contact: null });
  }

  // Each task opens its record on the Follow-ups tab: lead tasks on the lead page, contact tasks on the contact page.
  function openTask(task: LeadTask) {
    const base = task.entity_type === "lead" ? "leads" : "contacts";
    router.push(`/dashboard/${base}/${task.entity_id}?tab=followups`);
  }

  const isAssignee = (task: LeadTask) => user != null && task.assigned_to === user.id;

  function pick(task: LeadTask, mode: TaskActionMode) {
    setDetail({ task, mode });
  }

  async function changeStatus(task: LeadTask, status: InteractionStatus) {
    if (!token) return;
    if (status === "completed") {
      setDetail({ task, mode: "complete" });
      return;
    }
    setStatusError("");
    try {
      await updateInteraction(token, task.id, { status });
      toast.success("Status updated.");
      reload();
    } catch (caught) {
      setStatusError(caught instanceof ApiError ? caught.message : "Could not update the status. Try again.");
    }
  }

  // The page opens on Today, but late work is what needs action first. When nothing was chosen in the URL
  // and something is overdue, open on Overdue instead, so a manager never lands on an empty list while a
  // task is slipping. Picking any tile writes ?tab=, so their own choice is never overridden.
  const hasOverdue = summary.overdue > 0;
  const tabChosen = params.get("tab") !== null;
  useEffect(() => {
    if (hasOverdue && !tabChosen) {
      const next = new URLSearchParams(params.toString());
      next.set("tab", "overdue");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  }, [hasOverdue, tabChosen, params, pathname, router]);

  const offline =
    error instanceof ApiError &&
    (error.kind === "offline" || error.kind === "network" || error.kind === "timeout");

  // Panel filters, shown as the Filter panel's groups and as removable chips.
  const filterGroups: FilterGroup[] = [
    { key: "type", label: "Task type", value: filters.activityType, options: activityOptions },
    { key: "priority", label: "Priority", value: filters.priority, options: priorityOptions },
    { key: "status", label: "Status", value: filters.status, options: statusOptions },
    { key: "contact", label: "Contact type", value: filters.contactType, options: CONTACT_TYPE_OPTIONS },
    ...(head ? [{
      key: "assignee",
      label: "Employee",
      value: filters.assignedTo ? String(filters.assignedTo) : "",
      options: employees.map((e) => ({ value: String(e.id), label: e.name })),
    }] : []),
  ];
  const activeChips = filterGroups
    .filter((group) => group.value)
    .map((group) => ({ key: group.key, label: group.label, value: group.options.find((o) => o.value === group.value)?.label ?? group.value }));
  const filtered = Boolean(search.trim() || filters.dueDate || activeChips.length > 0);
  const currentBucket = BUCKETS.find((b) => b.key === bucket)!;

  const summaryTotal = summary.today + summary.overdue + summary.upcoming + summary.completed;
  const summaryReady = summaryTotal > 0 || !isLoading;

  const tableColumns = ["Task", "Type & priority", "Due", "Status", ...(head ? ["Owner"] : [])];

  function menuItems(task: LeadTask): MenuItem[] {
    const open = task.status !== "completed";
    const canReschedule = head || (isAssignee(task) && settings.allow_staff_reschedule);
    const viewLabel = task.entity_type === "lead" ? "View Lead" : "View Contact";
    const items: MenuItem[] = [{ key: "view", label: viewLabel, onSelect: () => openTask(task) }];
    if (open && canReschedule) items.push({ key: "reschedule", label: "Reschedule", onSelect: () => pick(task, "reschedule") });
    if (open && head && employees.length > 0) items.push({ key: "reassign", label: "Reassign", onSelect: () => pick(task, "reassign") });
    if (head) items.push({ key: "sep", separator: true }, { key: "delete", label: "Delete", danger: true, onSelect: () => pick(task, "delete") });
    return items;
  }

  // There are at most four, so each is its own button: one click, no menu to open first.
  const ACTION_ICONS: Record<string, LucideIcon> = { view: Eye, reschedule: CalendarClock, reassign: UserRoundPlus, delete: Trash2 };
  const actionMenu = (task: LeadTask) => (
    <div role="group" aria-label="Task actions" className="flex items-center justify-end gap-1 max-sm:shrink-0">
      {menuItems(task).map((item) => {
        if ("separator" in item) return null;
        const Icon = ACTION_ICONS[item.key];
        return (
          <button key={item.key} type="button" aria-label={String(item.label)} title={String(item.label)} onClick={item.onSelect}
            className={`tap-square inline-flex size-9 items-center justify-center rounded-control border border-navy-200 bg-white shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-8 ${item.danger ? "text-danger-600 hover:border-danger-200 hover:bg-danger-50" : "text-navy-600 hover:border-navy-300 hover:bg-navy-50"}`}>
            <Icon className="size-4" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );

  const dueLabel = (task: LeadTask) => {
    if (!task.due_at) return <span className="text-navy-300">—</span>;
    const minutes = overdueMinutes(task);
    return minutes > 0 ? (
      <div className="text-xs">
        <p className="font-medium text-danger-600">{overdueText(minutes)}</p>
        <p className="text-navy-400">{formatDate(task.due_at)}, {formatTime(task.due_at)}</p>
      </div>
    ) : (
      <div className="text-xs">
        <p className="text-navy-700">{formatDate(task.due_at)}</p>
        <p className="text-navy-400">{formatTime(task.due_at)}</p>
      </div>
    );
  };

  const typeLabel = (task: LeadTask) =>
    task.activity_type === "other" && task.custom_label ? task.custom_label : task.activity_type ? activityLabel(task.activity_type) : "";

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Tasks</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        {!summaryReady ? <SummarySkeleton /> : (
        <section aria-label="Task summary" className={SUMMARY_GRID}>
          {BUCKETS.map((b) => {
            const count = summary[b.key];
            const alert = b.key === "overdue" && count > 0;
            const tile = (
              <SummaryTile
                tone={b.key === "today" ? "dark" : alert ? "warning" : "default"}
                icon={b.icon}
                label={b.label}
                value={n(count)}
                valueClassName={alert ? "text-warning-600" : undefined}
                hint={b.key === "overdue" && count > 0 ? `${n(count)} past due` : b.hint}
              />
            );
            return (
              <SummaryTileButton
                key={b.key}
                active={bucket === b.key}
                label={`${b.label}: ${count} ${count === 1 ? "task" : "tasks"}. Show ${b.label.toLowerCase()} tasks.`}
                onClick={() => setParams({ tab: b.key })}
              >
                {tile}
              </SummaryTileButton>
            );
          })}
        </section>
        )}

        <Card padded={false} accent className="overflow-visible">
          <section aria-label="Task list">
            <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-center">
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search lead name, phone or task"
                  aria-label="Search tasks"
                  leading={<UiIcon name="search" className="size-4" />}
                  wrapperClassName="w-full md:w-72"
                />
              </div>
              <div className="flex w-full items-center gap-2 sm:flex-wrap xl:w-auto xl:flex-nowrap">
                <DateField
                  aria-label="Due date"
                  placeholder="Any due date"
                  value={filters.dueDate}
                  onChange={(next) => setParams({ date: next || null })}
                  wrapperClassName="min-w-0 flex-1 sm:w-48 sm:flex-none"
                />
                <ContactsFilterMenu title="Filter tasks" groups={filterGroups} onChange={(key, value) => setParams({ [key]: value || null })} onClear={() => setParams(Object.fromEntries(PANEL_KEYS.map((k) => [k, null])))} />
              </div>
            </div>

            {(activeChips.length > 0 || filtered) && (
              <div className="flex flex-wrap items-center gap-2 border-b border-navy-100 bg-navy-50/50 px-4 py-2.5">
                {filters.dueDate && (
                  <button type="button" onClick={() => setParams({ date: null })} aria-label={`Remove due date filter: ${filters.dueDate}`}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-100">
                    <span className="text-brand-600">Due</span>
                    {formatDate(filters.dueDate)}
                    <UiIcon name="close" className="size-3" />
                  </button>
                )}
                {activeChips.map((chip) => (
                  <button key={chip.key} type="button" onClick={() => setParams({ [chip.key]: null })} aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-100">
                    <span className="text-brand-600">{chip.label}</span>
                    {chip.value}
                    <UiIcon name="close" className="size-3" />
                  </button>
                ))}
                {filtered && <button type="button" onClick={clearFilters} className="px-2 text-xs font-medium text-navy-500 transition-colors hover:text-navy-900">Clear all</button>}
              </div>
            )}

            {error ? (
              <div className="p-4">
                <ErrorState
                  title="Unable to load tasks"
                  description={offline ? "You're offline or the server can't be reached." : (error as Error).message || "Could not load tasks."}
                  onRetry={reload}
                />
              </div>
            ) : (
              <>
                {statusError && <p role="alert" className="px-5 pt-3 text-sm text-danger-600">{statusError}</p>}

                {/* Phones and tablets: one card per task. */}
                <div className="lg:hidden">
                  {isLoading && items.length === 0 ? (
                    <TaskCardsSkeleton />
                  ) : items.length === 0 ? (
                    <EmptyState
                      icon="check"
                      title={filtered ? "No tasks match these filters." : currentBucket.emptyMsg}
                      action={filtered ? <Button onClick={clearFilters}>Clear Filters</Button> : undefined}
                    />
                  ) : (
                    <ul className="divide-y divide-navy-100">
                      {items.map((task) => {
                        const overdue = overdueMinutes(task) > 0;
                        return (
                          <li key={task.id} className={`relative px-3.5 py-3 ${overdue ? "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-danger-600" : ""}`}>
                            <div className="flex items-start justify-between gap-2">
                              <button type="button" onClick={() => openTask(task)} className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
                                <p className="truncate text-[14px] font-semibold text-navy-900">{task.title || "Follow-up"}</p>
                                <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-navy-500">
                                  <span className="truncate">{task.lead_name}</span>
                                  {task.lead_phone && <span className="shrink-0 tabular-nums text-navy-400">· {task.lead_phone}</span>}
                                </p>
                              </button>
                            </div>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {typeLabel(task) && <StatusPill tone="neutral" dot={false}>{typeLabel(task)}</StatusPill>}
                              <StatusPill tone={PRIORITY_TONE[task.priority] ?? "neutral"}>{priorityLabel(task.priority)}</StatusPill>
                              {task.entity_type === "contact" && <StatusPill tone="info" dot={false} size="sm">Contact</StatusPill>}
                              <div className="ml-auto" onClick={(e) => e.stopPropagation()}>
                                <StatusSelect task={task} editable={isAssignee(task)} onChange={(status) => void changeStatus(task, status)} />
                              </div>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">{dueLabel(task)}</div>
                              <div onClick={(e) => e.stopPropagation()}>{actionMenu(task)}</div>
                            </div>
                            {head && (
                              <p className="mt-2 text-xs text-navy-500">Owner: {task.assigned_to_name ?? <span className="text-warning-600">Unassigned</span>}</p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Desktop: a table. */}
                <TableWrap className="hidden rounded-none border-0 shadow-none lg:block">
                  <Table className="w-full min-w-full [&_td]:align-middle">
                    <THead>
                      <tr>
                        {tableColumns.map((col) => <Th key={col}>{col}</Th>)}
                        <th scope="col" className="w-16 bg-navy-50 px-4 py-2.5 text-center text-[13px] font-medium text-navy-500">Action</th>
                      </tr>
                    </THead>
                    <tbody>
                      {isLoading && items.length === 0 ? (
                        Array.from({ length: 8 }).map((_, i) => (
                          <Tr key={i}>
                            {Array.from({ length: tableColumns.length + 1 }).map((__, col) => <Td key={col}><Skeleton className="h-3.5 w-20" /></Td>)}
                          </Tr>
                        ))
                      ) : items.length === 0 ? (
                        <tr>
                          <td colSpan={tableColumns.length + 1}>
                            <EmptyState
                              icon="check"
                              title={filtered ? "No tasks match these filters." : currentBucket.emptyMsg}
                              action={filtered ? <Button onClick={clearFilters}>Clear Filters</Button> : undefined}
                            />
                          </td>
                        </tr>
                      ) : (
                        items.map((task) => {
                          const overdue = overdueMinutes(task) > 0;
                          return (
                            <Tr
                              key={task.id}
                              interactive
                              onClick={() => openTask(task)}
                              className="group"
                            >
                              <Td className={overdue ? "shadow-[inset_3px_0_0_var(--color-danger-600)]" : undefined}>
                                <div className="min-w-0">
                                  <p className="truncate text-[13.5px] font-semibold text-navy-900 group-hover:text-brand-700">{task.title || "Follow-up"}</p>
                                  <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-navy-500">
                                    <span className="truncate">{task.lead_name}</span>
                                    {task.lead_phone && <span className="shrink-0 tabular-nums text-navy-400">· {task.lead_phone}</span>}
                                    {task.entity_type === "contact" && <StatusPill tone="info" dot={false} size="sm">Contact</StatusPill>}
                                  </p>
                                </div>
                              </Td>
                              <Td>
                                <div className="flex flex-col items-start gap-1.5">
                                  {typeLabel(task) ? <StatusPill tone="neutral" dot={false}>{typeLabel(task)}</StatusPill> : <span className="text-navy-300" aria-label="No type">—</span>}
                                  <StatusPill tone={PRIORITY_TONE[task.priority] ?? "neutral"}>{priorityLabel(task.priority)}</StatusPill>
                                </div>
                              </Td>
                              <Td>{dueLabel(task)}</Td>
                              <Td onClick={(e) => e.stopPropagation()}>
                                <StatusSelect task={task} editable={isAssignee(task)} onChange={(status) => void changeStatus(task, status)} />
                              </Td>
                              {head && <Td>{task.assigned_to_name ?? <span className="text-warning-600">Unassigned</span>}</Td>}
                              <td
                                className="bg-white px-4 text-center transition-colors group-hover:bg-brand-50"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {actionMenu(task)}
                              </td>
                            </Tr>
                          );
                        })
                      )}
                    </tbody>
                  </Table>
                </TableWrap>

                {!isLoading && total > 0 && (
                  <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5" aria-label="Tasks pagination">
                    <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{items.length}</span> of <span className="font-medium text-navy-800">{total}</span> tasks</p>
                    {hasMore && <Button variant="primary" onClick={loadMore} loading={isLoadingMore}>{isLoadingMore ? "Loading…" : "Load More"}</Button>}
                  </nav>
                )}
              </>
            )}
          </section>
        </Card>
      </div>

      {detail && (
        <TaskDetailModal
          detail={detail}
          employees={employees}
          onClose={() => setDetail(null)}
          onChanged={() => { reload(); setDetail(null); }}
        />
      )}
    </div>
  );
}

export default function TasksView() {
  // The filters live in ?tab= and the other query params, which need a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <TasksPage />
    </Suspense>
  );
}
