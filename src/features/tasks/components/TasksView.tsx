"use client";

/**
 * /dashboard/tasks — every lead follow-up in one place, table layout matching the Leads page.
 *
 *   Toolbar   search + group chips (Today/Overdue/Upcoming/Completed) + due-date picker +
 *             task type, priority, status, contact type and assignee filters. All filters except
 *             search live in the URL (?tab, ?date, ?type, ?priority, ?status, ?contact, ?assignee).
 *   Table     Lead, Title, Type, Priority, Status, Due, Assigned To, Action
 *   Status    dropdown only the assignee can change; choosing Completed opens the completion form
 *   Action    three-dot menu: View Lead, Reschedule, Reassign, Delete (by role rules)
 *   Detail    clicking a row opens the task card; the menu opens each action directly
 */

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, DropdownMenu, EmptyState, ErrorState, Input, Modal, SelectMenu, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon, type MenuItem, type StatusTone } from "@/components/ui";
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
  useTaskStatusStyle,
} from "@/features/leads/components/FollowupCard";
import LeadTaskActions, { type TaskActionMode } from "@/features/leads/components/LeadTaskActions";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import ContactDetailModal from "@/features/contacts/components/ContactDetailModal";
import { listContacts } from "@/features/contacts/api/contacts";
import { fromApi, type Contact } from "@/features/contacts/utils";
import { useLeadTasks, type TaskFilters } from "../hooks/useLeadTasks";
import { staticOptions, useEnumOptions } from "@/hooks/useEnumOptions";

// ── Constants ─────────────────────────────────────────────────────────────────

const BUCKETS: { key: LeadTaskBucket; label: string; emptyMsg: string }[] = [
  { key: "today",    label: "Today",    emptyMsg: "Nothing due today." },
  { key: "overdue",  label: "Overdue",  emptyMsg: "No overdue follow-ups. Nice work." },
  { key: "upcoming", label: "Upcoming", emptyMsg: "No upcoming follow-ups scheduled." },
  { key: "completed",label: "Completed",emptyMsg: "No completed follow-ups yet." },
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
  { value: "high",   label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low",    label: "Low" },
]);

const FALLBACK_TYPES = staticOptions(ACTIVITY_TYPE_FALLBACK);

const ALL = "__all__";
const withAll = (label: string, options: { value: string; label: string }[]) => [{ value: ALL, label: `All ${label}` }, ...options];
const PRIORITY_TONE: Record<string, StatusTone> = { high: "danger", medium: "warning", low: "success" };

type Employee = { id: number; name: string };
type Detail = { task: LeadTask; mode: TaskActionMode };

// ── Sub-components ────────────────────────────────────────────────────────────

function SkeletonRows({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <Tr key={i}>
          {Array.from({ length: columns }).map((__, col) => (
            <Td key={col}><Skeleton className="h-3.5 w-20" /></Td>
          ))}
        </Tr>
      ))}
    </>
  );
}

function StatusSelect({ task, editable, onChange }: {
  task: LeadTask;
  editable: boolean;
  onChange: (status: InteractionStatus) => void;
}) {
  const { options } = useEnumOptions("task_status", TASK_STATUS_FALLBACK);
  const { className } = useTaskStatusStyle()(task.status);
  const locked = !editable || task.status === "completed";
  return (
    <select
      aria-label="Task status"
      value={task.status}
      disabled={locked}
      onChange={(e) => onChange(e.target.value as InteractionStatus)}
      className={`h-7 min-h-0 w-auto cursor-pointer rounded-full border-0 py-0 pl-3 pr-7 text-xs font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:cursor-default ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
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

// ── Main view ─────────────────────────────────────────────────────────────────

export default function TasksView() {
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
  const [contactDetail, setContactDetail] = useState<Contact | null>(null);
  const [, setOpeningContactId] = useState<number | null>(null);
  const [openError, setOpenError] = useState("");

  const { settings } = useFollowupSettings();

  /** Contact follow-up row: load the contact and open its Follow-ups tab. */
  async function openContactTask(task: LeadTask) {
    if (!token) return;
    setOpenError("");
    setOpeningContactId(task.entity_id);
    try {
      // The list returns the full contact shape the modal needs, with the same visibility rules as the contacts page.
      const page = await listContacts(token, { search: task.lead_phone ?? "", limit: 100 });
      const match = page.items.find((item) => item.id === task.entity_id);
      if (!match) throw new Error("not-found");
      setContactDetail(fromApi(match));
    } catch (caught) {
      setOpenError(caught instanceof ApiError ? caught.message : "Could not open this contact. Try again.");
    } finally {
      setOpeningContactId(null);
    }
  }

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

  /** Clears search and every filter, but keeps the chosen group (Today, Overdue, ...). */
  function clearFilters() {
    setSearch("");
    setParams({ assignee: null, date: null, type: null, priority: null, status: null, contact: null });
  }

  const openLead = (leadId: number) => router.push(`/dashboard/leads?lead=${leadId}`);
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
      reload();
    } catch (caught) {
      setStatusError(caught instanceof ApiError ? caught.message : "Could not update the status. Try again.");
    }
  }

  const offline =
    error instanceof ApiError &&
    (error.kind === "offline" || error.kind === "network" || error.kind === "timeout");
  const filtered = Boolean(
    search.trim() || filters.assignedTo || filters.dueDate || filters.activityType ||
    filters.priority || filters.status || filters.contactType,
  );
  const currentBucket = BUCKETS.find((b) => b.key === bucket)!;

  const tableColumns = ["Lead", "Title", "Type", "Priority", "Status", "Due", ...(head ? ["Assigned To"] : [])];

  function menuItems(task: LeadTask): MenuItem[] {
    const open = task.status !== "completed";
    const canReschedule = head || (isAssignee(task) && settings.allow_staff_reschedule);
    const items: MenuItem[] = [{ key: "view", label: "View Lead", onSelect: () => openLead(task.entity_id) }];
    if (open && canReschedule) items.push({ key: "reschedule", label: "Reschedule", onSelect: () => pick(task, "reschedule") });
    if (open && head && employees.length > 0) items.push({ key: "reassign", label: "Reassign", onSelect: () => pick(task, "reassign") });
    if (head) items.push({ key: "sep", separator: true }, { key: "delete", label: "Delete", danger: true, onSelect: () => pick(task, "delete") });
    return items;
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Tasks</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        <p className="text-sm text-navy-500">{head ? "Follow-ups across all leads" : "Your follow-ups across all your leads"}</p>

        <Card padded={false} accent className="overflow-visible">
          <section aria-label="Task list">
            <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search lead name, phone or task"
                  aria-label="Search tasks"
                  leading={<UiIcon name="search" className="size-4" />}
                  wrapperClassName="w-full lg:w-80"
                />

                <div role="group" aria-label="Task group" className="-mx-1 flex gap-1 self-start overflow-x-auto rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60 max-lg:max-w-full">
                  {BUCKETS.map((b) => {
                    const active = b.key === bucket;
                    return (
                      <button
                        key={b.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setParams({ tab: b.key })}
                        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:h-8 ${
                          active ? "bg-brand-gradient text-white shadow-brand" : "text-navy-600 hover:bg-white hover:text-navy-900"
                        }`}
                      >
                        {b.label}{" "}
                        <span className={`tabular-nums text-xs ${active ? "text-white/80" : "text-navy-400"}`}>({summary[b.key]})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <Input
                  type="date"
                  aria-label="Due date"
                  title="Show tasks due on this day"
                  value={filters.dueDate}
                  onChange={(e) => setParams({ date: e.target.value || null })}
                  wrapperClassName="col-span-2 sm:col-span-1 sm:w-44"
                />
                <SelectMenu aria-label="Task type" placeholder="Type" value={filters.activityType || undefined} onValueChange={(v) => setParams({ type: v === ALL ? null : v })} options={withAll("types", activityOptions)} wrapperClassName="min-w-0 sm:w-40" />
                <SelectMenu aria-label="Priority" placeholder="Priority" value={filters.priority || undefined} onValueChange={(v) => setParams({ priority: v === ALL ? null : v })} options={withAll("priorities", priorityOptions)} wrapperClassName="min-w-0 sm:w-40" />
                <SelectMenu aria-label="Filter by status" placeholder="Status" value={filters.status || undefined} onValueChange={(v) => setParams({ status: v === ALL ? null : v })} options={withAll("statuses", statusOptions)} wrapperClassName="min-w-0 sm:w-40" />
                <SelectMenu aria-label="Contact type" placeholder="Contact type" value={filters.contactType || undefined} onValueChange={(v) => setParams({ contact: v === ALL ? null : v })} options={withAll("contact types", CONTACT_TYPE_OPTIONS)} wrapperClassName="min-w-0 sm:w-44" />
                {head && (
                  <SelectMenu aria-label="Assigned to" placeholder="Employee" value={filters.assignedTo ? String(filters.assignedTo) : undefined} onValueChange={(v) => setParams({ assignee: v === ALL ? null : v })} options={withAll("employees", employees.map((e) => ({ value: String(e.id), label: e.name })))} wrapperClassName="min-w-0 sm:w-48" />
                )}
                {filtered && <Button variant="ghost" onClick={clearFilters} className="col-span-2 sm:col-span-1">Clear Filters</Button>}
              </div>
            </div>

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
                {openError && <p role="alert" className="px-5 pt-3 text-sm text-danger-600">{openError}</p>}
                <TableWrap className="rounded-none border-0 shadow-none">
                  <Table className="w-max min-w-full [&_td]:whitespace-nowrap">
                    <THead>
                      <tr>
                        {tableColumns.map((col) => <Th key={col}>{col}</Th>)}
                        <th scope="col" className="sticky right-0 z-10 bg-navy-50 px-4 py-2.5 text-center text-[13px] font-medium text-navy-500 shadow-[-8px_0_8px_-8px_rgba(16,24,40,0.14)]">Action</th>
                      </tr>
                    </THead>
                    <tbody>
                      {isLoading ? (
                        <SkeletonRows columns={tableColumns.length + 1} />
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
                          const minutes = overdueMinutes(task);
                          const isOverdue = minutes > 0;
                          const actType = task.activity_type === "other" && task.custom_label ? task.custom_label : activityLabel(task.activity_type);
                          return (
                            <Tr
                              key={task.id}
                              interactive
                              onClick={() => {
                                // Lead follow-ups open the task card; contact follow-ups open the contact's Follow-ups tab.
                                if (task.entity_type === "lead") setDetail({ task, mode: "idle" });
                                else void openContactTask(task);
                              }}
                              className="group"
                            >
                              <Td>
                                <div className="max-w-[200px]">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate font-medium text-navy-900 group-hover:text-brand-700">{task.lead_name}</span>
                                    {task.entity_type === "contact" && <StatusPill tone="info" dot={false} size="sm">Contact</StatusPill>}
                                  </div>
                                  {task.lead_phone && <div className="text-xs tabular-nums text-navy-500">{task.lead_phone}</div>}
                                </div>
                              </Td>
                              <Td>{task.title ? <span className="block max-w-[200px] truncate">{task.title}</span> : <span className="text-navy-300">—</span>}</Td>
                              <Td><StatusPill tone="neutral" dot={false}>{actType}</StatusPill></Td>
                              <Td><StatusPill tone={PRIORITY_TONE[task.priority] ?? "neutral"}>{priorityLabel(task.priority)}</StatusPill></Td>
                              <Td onClick={(e) => e.stopPropagation()}>
                                <StatusSelect task={task} editable={isAssignee(task)} onChange={(status) => void changeStatus(task, status)} />
                              </Td>
                              <Td>
                                {task.due_at ? (
                                  <div className="text-xs">
                                    {isOverdue ? <p className="font-medium text-danger-600">{overdueText(minutes)}</p> : <p className="text-navy-700">{formatDate(task.due_at)}</p>}
                                    <p className="text-navy-400">{formatTime(task.due_at)}</p>
                                  </div>
                                ) : <span className="text-navy-300">—</span>}
                              </Td>
                              {head && <Td>{task.assigned_to_name ?? <span className="text-navy-400">Unassigned</span>}</Td>}
                              <td
                                className="sticky right-0 z-10 bg-white px-4 text-center shadow-[-8px_0_8px_-8px_rgba(16,24,40,0.14)] transition-colors group-hover:bg-brand-50"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <DropdownMenu
                                  label="Task actions"
                                  items={menuItems(task)}
                                  trigger={
                                    <button type="button" aria-label="Task actions" className="inline-flex size-11 items-center justify-center rounded-control border border-navy-200 bg-white text-navy-600 shadow-card transition-colors hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-8">
                                      <UiIcon name="dots" className="size-4" />
                                    </button>
                                  }
                                />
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

      {/* Contact follow-up (Phase 4.2): the contact's Follow-ups tab, so the task is handled from the contact. */}
      <ContactDetailModal
        contact={contactDetail}
        initialTab="followups"
        onClose={() => { setContactDetail(null); reload(); }}
        onEdit={() => { setContactDetail(null); }}
        onDelete={() => { setContactDetail(null); }}
      />
    </div>
  );
}
