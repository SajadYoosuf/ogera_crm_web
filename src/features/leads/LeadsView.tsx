"use client";

/**
 * LeadsView — the main client component for the /leads route.
 *
 * Layout by screen size:
 *   phone (< md)    — one card per lead (LeadCard); the table is hidden
 *   tablet (md–xl)  — the table, with the lower-priority columns (tags, created by) hidden
 *   desktop (xl+)   — the full table
 *
 * Styling matches the Contacts screen: the shared top bar, an actions row (count + Manage + Add lead),
 * an accented Card with the toolbar, the shared Table with a sticky Action column, and the pill pager.
 * The lead detail view is a single centered modal (LeadModal / LeadDetailModal).
 *
 * DATA FLOW:
 *   useLeadsList()     — paginated list from GET /leads
 *   useLeadConvert()   — confirmation modal → POST /leads/{id}/convert
 *   updateLead()       — inline status and assignee changes in rows and cards
 *   listEmployees()    — every active employee, fetched once on mount for assignee dropdowns
 *   listLeadStatuses() — fetched once on mount; the status dropdown's only source of truth
 *   listBranches()     — fetched once on mount; shared with the Contacts branch dropdown
 *   listLeadSources()  — fetched once on mount; shared with the Contacts source dropdown
 *
 * Nothing about a tenant's statuses, sources, branches or staff is hardcoded here.
 */

import { useState, useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { useCanDo } from "@/hooks/usePermission";
import { PAGE_SIZE, useLeadsList, type LeadFilters } from "@/features/leads/hooks/useLeadsList";
import { useLeadConvert } from "@/features/leads/hooks/useLeadConvert";
import LeadModal from "@/features/leads/components/LeadModal";
import ConvertLeadModal from "@/features/leads/components/ConvertLeadModal";
import LeadCard from "@/features/leads/components/LeadCard";
import LeadStatusSelect from "@/features/leads/components/LeadStatusSelect";
import { isLeadConverted } from "@/features/leads/api/leads";
import { createdAtClass, formatCreatedAt, formatCreatedAtFull, leadDisplayName } from "@/features/leads/leadDisplay";
import BulkAssignModal from "@/features/leads/components/BulkAssignModal";
import LeadsFilterMenu from "@/features/leads/components/LeadsFilterMenu";
import LeadsMoreMenu from "@/features/leads/components/LeadsMoreMenu";
import LeadImportModal from "@/features/leads/components/LeadImportModal";
import LeadExportModal from "@/features/leads/components/LeadExportModal";
import FilterSelect from "@/components/FilterSelect";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Input, Modal, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon } from "@/components/ui";
import { pageItems } from "@/lib/shared/pagination";
import DateRangePicker from "@/components/DateRangePicker";
import type { FilterGroup } from "@/components/FilterPanel";
import { updateLead, deleteLead, bulkDeleteLeads, listLeadStatuses, getLead, type BulkDeleteLeadsFilters, type LeadStatus, type LeadStatusOption, type Lead } from "@/features/leads/api/leads";
import LeadActionMenu from "@/features/leads/components/LeadActionMenu";
import Spinner from "@/components/Spinner";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import LeadFollowupModal from "@/features/leads/components/LeadFollowupModal";
import LeadDetailModal from "@/features/leads/components/LeadDetailModal";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { listBranches, listLeadSources, type BranchOption, type LeadSource } from "@/features/contacts/api/contacts";

// ── WhatsApp cell: phone number + sent/not-sent indicator ─────────────────────

function WhatsAppCell({ phone, sent }: { phone: string | null; sent: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="truncate tabular-nums text-navy-700">{phone || <span className="text-navy-400">—</span>}</span>
      {sent
        ? <span title="WhatsApp sent"><StatusPill tone="success" size="sm">Sent</StatusPill></span>
        : <span title="WhatsApp not sent"><StatusPill dot={false} size="sm">Not sent</StatusPill></span>}
    </div>
  );
}

// ── Skeleton loading rows / cards ─────────────────────────────────────────────

function SkeletonRows({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <Tr key={i}>
          {Array.from({ length: columns + 1 }).map((__, col) => (
            <Td key={col}><Skeleton className="h-3.5 w-20" /></Td>
          ))}
        </Tr>
      ))}
    </>
  );
}

function SkeletonCards() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="space-y-3 px-4 py-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-9 w-full" />
        </li>
      ))}
    </>
  );
}

/** First letter or digit of the name for the avatar; "?" for a lead with no name (shown as "—"). */
function leadInitial(lead: { first_name: string | null; last_name: string | null }): string {
  const first = leadDisplayName(lead).trim().charAt(0);
  return /[\p{L}\p{N}]/u.test(first) ? first.toUpperCase() : "?";
}

const PLUS_ICON = <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

// ── Component ─────────────────────────────────────────────────────────────────

/** Lower-priority columns: shown from xl up. Tablets hide them to keep the table readable; phones show the same details on the card. */
const WIDE_ONLY_COLUMNS = new Set(["Tags", "Created by"]);

export default function LeadsView() {
  const { token, user } = useAuth();
  // Admin/manager see every lead and the bulk tools; staff see only their own leads.
  const canManage = isLeadHead(user);
  const can = useCanDo();
  const canExport = canManage && can("leads", "export");
  const canAssign = canManage && can("leads", "assign");
  const canImport = canManage && can("leads", "import");
  const canCreate = can("leads", "create");
  const list = useLeadsList();
  const [openLeadId, setOpenLeadId] = useState<number | null>(null);
  const [detailLeadId, setDetailLeadId] = useState<number | null>(null);
  const [preloadedLead, setPreloadedLead] = useState<Lead | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  async function openLeadDetail(leadId: number) {
    if (!token) return;
    setLoadingDetailId(leadId);
    try {
      const lead = await getLead(token, leadId);
      setPreloadedLead(lead);
      setDetailLeadId(leadId);
    } catch {
      setPreloadedLead(null);
      setDetailLeadId(leadId);
    } finally {
      setLoadingDetailId(null);
    }
  }

  // Deep link from a notification: /dashboard/leads?lead=42 opens that lead's detail.
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const linkedLead = searchParams.get("lead");
  useEffect(() => {
    const id = Number(linkedLead);
    if (!linkedLead || !Number.isInteger(id) || id <= 0) return;
    // Deferred to a timer, as useLeadsList does, so the fetch starts after this effect has finished.
    const timer = window.setTimeout(() => { void openLeadDetail(id); }, 0);
    return () => window.clearTimeout(timer);
    // openLeadDetail reads the token at call time; re-running on the link alone is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedLead]);
  // The link is one-shot: once it has opened the detail, drop ?lead= from the URL. Otherwise coming back
  // to this page later (back button, restored tab, refresh) would reopen that lead's detail by itself.
  useEffect(() => {
    if (linkedLead) router.replace(pathname);
  }, [linkedLead, pathname, router]);
  const closeDetail = () => { setDetailLeadId(null); setPreloadedLead(null); };

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [ioDialog, setIoDialog] = useState<"import" | "export" | null>(null);

  // Inline update tracking: which row is mid-request, and which one just
  // succeeded (briefly shows a checkmark instead of the spinner).
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [justUpdatedStatusId, setJustUpdatedStatusId] = useState<number | null>(null);
  const [updatingAssigneeId, setUpdatingAssigneeId] = useState<number | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Toast for inline update failures — auto-dismisses after 4 s
  const [updateError, setUpdateError] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setUpdateError(msg);
    toastTimer.current = setTimeout(() => setUpdateError(null), 4000);
  }

  // Reference data, fetched once on mount — nothing here is hardcoded in the frontend;
  // every dropdown's options come from the backend table that owns them.
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [statuses, setStatuses] = useState<LeadStatusOption[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  useEffect(() => {
    if (!token) return;
    // The employee list feeds admin/manager-only controls; staff would get a 403.
    // listAllEmployees walks every page, so a team bigger than one page (100) still shows everyone.
    if (canManage) listAllEmployees(token).then(({ employees: all }) => setEmployees(all.filter((e) => e.is_active !== false))).catch(() => {});
    listLeadStatuses(token).then(setStatuses).catch(() => {});
    listBranches(token).then(setBranches).catch(() => {});
    listLeadSources(token).then(setLeadSources).catch(() => {});
  }, [token, canManage]);

  // Source / Status / Assigned, grouped for the single "Filter" button (LeadsFilterMenu)
  // instead of three separate dropdowns competing for space in the toolbar row.
  const filterGroups: FilterGroup[] = [
    { key: "source_id", label: "Source", value: list.filters.source_id === "" ? "" : String(list.filters.source_id), options: leadSources.map((s) => ({ value: String(s.id), label: s.name })) },
    {
      key: "status", label: "Status", value: list.filters.status,
      options: [...statuses.map((s) => ({ value: s.value, label: s.label })), { value: "converted", label: "Converted" }],
    },
    // Staff only ever see their own leads, so filtering by assignee means nothing to them.
    ...(canManage
      ? [{ key: "assigned_to", label: "Assigned to", value: list.filters.assigned_to, options: employees.map((emp) => ({ value: String(emp.id), label: emp.name })) }]
      : []),
  ];

  function handleFilterMenuChange(key: string, value: string) {
    if (key === "source_id") list.changeFilter("source_id", value ? Number(value) : "");
    else list.changeFilter(key as keyof LeadFilters, value);
  }

  const converter = useLeadConvert(() => { void list.loadLeads(); });

  // Activity log and follow-up modals — track which lead's id each is open for
  const [activityLogLeadId, setActivityLogLeadId] = useState<number | null>(null);
  const [followupLeadId, setFollowupLeadId] = useState<number | null>(null);

  /** Called when the user changes the status dropdown inline in a row or card. */
  async function handleStatusChange(leadId: number, newStatus: LeadStatus) {
    if (!token) return;
    setUpdatingStatusId(leadId);
    try {
      await updateLead(token, leadId, { status: newStatus });
      void list.loadLeads();
      if (successTimer.current) clearTimeout(successTimer.current);
      setJustUpdatedStatusId(leadId);
      successTimer.current = setTimeout(() => setJustUpdatedStatusId(null), 1500);
    } catch {
      showToast("Status update failed. Please try again.");
    } finally {
      setUpdatingStatusId(null);
    }
  }

  /** Called when the user changes the assignee dropdown. An empty value unassigns the lead (sends null). */
  async function handleAssignChange(leadId: number, value: string) {
    if (!token) return;
    const assigned_to = value ? Number(value) : null;
    setUpdatingAssigneeId(leadId);
    try {
      await updateLead(token, leadId, { assigned_to });
      void list.loadLeads();
    } catch {
      showToast("Assignee update failed. Please try again.");
    } finally {
      setUpdatingAssigneeId(null);
    }
  }

  async function handleDeleteLead(leadId: number) {
    if (!token) return;
    try {
      await deleteLead(token, leadId);
      void list.loadLeads();
    } catch {
      showToast("Delete failed. Please try again.");
    }
  }

  // Bulk delete: removes every lead matching the current filters and search (same rules as the list).
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState("");
  const bulkDeleteCount = list.total;
  const bulkDeleteDisabled = !list.hasFilters && !list.submittedSearch.trim();

  function currentFilterPayload(): BulkDeleteLeadsFilters {
    const f = list.filters;
    return {
      status: f.status || undefined,
      source_id: f.source_id !== "" ? Number(f.source_id) : undefined,
      assigned_to: f.assigned_to ? Number(f.assigned_to) : undefined,
      date_from: f.date_from || undefined,
      date_to: f.date_to || undefined,
      search: list.submittedSearch.trim() || undefined,
    };
  }

  async function confirmBulkDelete() {
    if (!token) return;
    setBulkDeleting(true);
    setBulkDeleteError("");
    try {
      const { deleted } = await bulkDeleteLeads(token, currentFilterPayload());
      setBulkDeleteOpen(false);
      showToast(`Deleted ${deleted} ${deleted === 1 ? "lead" : "leads"}.`);
      void list.loadLeads();
    } catch (caught) {
      setBulkDeleteError(caught instanceof Error ? caught.message : "Could not delete the leads. Please try again.");
    } finally {
      setBulkDeleting(false);
    }
  }

  const tableColumns = ["Name", "Source", "Branch", "Tags", "WhatsApp", "Status", ...(canManage ? ["Assigned"] : []), "Created by", "Created"];
  const showEmpty = !list.isLoading && list.leads.length === 0;

  /** The action menu for one lead — the same menu in the table row and the phone card. */
  const actionMenuFor = (lead: (typeof list.leads)[number]) => (
    <LeadActionMenu
      lead={lead}
      onEdit={() => setOpenLeadId(lead.id)}
      onActivityLog={() => setActivityLogLeadId(lead.id)}
      onFollowup={() => setFollowupLeadId(lead.id)}
      onConvert={() => converter.openModal(lead.id, lead)}
      onDelete={canManage ? handleDeleteLead : undefined}
    />
  );

  const rangeStart = (list.page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(list.page * PAGE_SIZE, list.total);
  const filtered = list.hasFilters || !!list.submittedSearch;

  return (
    <div className="flex min-h-full flex-col">
      {/* aria-live region — announces async feedback to screen readers */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{updateError}</div>

      {/* Bulk delete confirmation — shows the live count of leads the current filters match */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        busy={bulkDeleting}
        size="sm"
        title={`Delete ${bulkDeleteCount.toLocaleString()} ${bulkDeleteCount === 1 ? "lead" : "leads"}?`}
        description="This removes every lead that matches the current filters and search. The leads are hidden from the list. This cannot be undone from this page."
        footer={<>
          <Button onClick={() => setBulkDeleteOpen(false)} disabled={bulkDeleting}>Cancel</Button>
          <Button variant="danger" onClick={() => void confirmBulkDelete()} loading={bulkDeleting} disabled={bulkDeleteCount === 0}>{bulkDeleting ? "Deleting…" : "Delete leads"}</Button>
        </>}
      >
        {bulkDeleteError ? <p role="alert" className="text-sm text-danger-600">{bulkDeleteError}</p> : null}
      </Modal>

      {/* Toast banner for inline update failures */}
      {updateError && (
        <div role="alert" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-card bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          <UiIcon name="alert" className="size-4 shrink-0 text-danger-200" />
          <span className="min-w-0 flex-1">{updateError}</span>
          <button type="button" onClick={() => setUpdateError(null)} className="ml-2 flex size-8 shrink-0 items-center justify-center rounded-control opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white" aria-label="Dismiss">
            <UiIcon name="close" className="size-3.5" />
          </button>
        </div>
      )}

      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Leads</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        {/* Page actions live here, not in the top bar: the top bar is for search, alerts and the account on every page. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500">
            {list.isLoading && !list.total
              ? "Loading leads…"
              : <><span className="font-medium text-navy-800">{list.total.toLocaleString()}</span> {filtered ? "matching leads" : list.total === 1 ? "lead" : "leads"}</>}
          </p>
          <div className="flex items-center gap-2">
            {/* Import, export and bulk assign: admin/manager + fine-grained permission. */}
            {(canImport || canExport || canAssign) && (
              <LeadsMoreMenu
                onImport={canImport ? () => setIoDialog("import") : undefined}
                onExport={canExport ? () => setIoDialog("export") : undefined}
                onBulkAssign={canAssign ? () => setIsBulkAssignOpen(true) : undefined}
              />
            )}
            {canCreate && <Button variant="primary" onClick={() => setIsCreateOpen(true)} leadingIcon={PLUS_ICON}>Add lead</Button>}
          </div>
        </div>

        <Card padded={false} accent aria-label="Lead list" className="flex min-w-0 flex-col overflow-visible">
          {/* Toolbar: search + filters — same row structure as the Contacts screen */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <form onSubmit={(e) => e.preventDefault()} role="search" className="w-full sm:w-72">
              <Input
                id="leads-search" type="search" aria-label="Search leads" autoComplete="off"
                value={list.search} onChange={(e) => list.setSearch(e.target.value)}
                placeholder="Search name or phone…"
                leading={<UiIcon name="search" className="size-4" />}
              />
            </form>

            <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:flex-nowrap">
              <DateRangePicker
                label="Created" bare
                from={list.filters.date_from} to={list.filters.date_to}
                onChange={list.setDateRange}
                emptyLabel="All time"
                className="w-auto"
              />
              <LeadsFilterMenu
                groups={filterGroups}
                onChange={handleFilterMenuChange}
                onClear={list.clearFilters}
                onDeleteMatching={canManage ? () => { setBulkDeleteError(""); setBulkDeleteOpen(true); } : undefined}
                deleteDisabled={bulkDeleteDisabled}
              />
            </div>
          </div>

          <div className="min-w-0">
            {list.error ? (
              <div className="p-4"><ErrorState title="Unable to load leads" description={list.error} onRetry={() => void list.loadLeads()} /></div>
            ) : showEmpty ? (
              <EmptyState
                icon="inbox"
                title={filtered || list.search ? "No matches found" : "No leads yet"}
                description={filtered || list.search ? "Try a different search term or adjust your filters." : "Add your first lead to get started."}
                action={filtered || list.search
                  ? <Button onClick={list.clearFilters}>Clear filters</Button>
                  : canCreate ? <Button variant="primary" onClick={() => setIsCreateOpen(true)} leadingIcon={PLUS_ICON}>Add your first lead</Button> : undefined}
              />
            ) : (
              <>
                {/* Phones: one card per lead */}
                <ul className="divide-y divide-navy-100 md:hidden" aria-label="Leads" aria-busy={list.isLoading}>
                  {list.isLoading && list.leads.length === 0 ? <SkeletonCards /> : list.leads.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      statuses={statuses}
                      canManage={canManage}
                      employees={employees}
                      isStatusUpdating={updatingStatusId === lead.id}
                      statusJustUpdated={justUpdatedStatusId === lead.id}
                      isAssigneeUpdating={updatingAssigneeId === lead.id}
                      onOpen={() => void openLeadDetail(lead.id)}
                      onStatusChange={(value) => void handleStatusChange(lead.id, value)}
                      onAssignChange={(value) => void handleAssignChange(lead.id, value)}
                      actionMenu={actionMenuFor(lead)}
                    />
                  ))}
                </ul>

                {/* Tablet and up: the table */}
                <TableWrap className="hidden w-full min-w-0 md:block">
                  <Table className="w-max min-w-full [&_td]:whitespace-nowrap" aria-busy={list.isLoading}>
                    <THead>
                      <tr>
                        {tableColumns.map((column) => (
                          <Th key={column} className={WIDE_ONLY_COLUMNS.has(column) ? "hidden xl:table-cell" : undefined}>{column}</Th>
                        ))}
                        <Th align="center" className="sticky right-0 z-10 bg-navy-50 shadow-[-8px_0_8px_-8px_rgba(16,42,67,0.15)]">Action</Th>
                      </tr>
                    </THead>
                    <tbody>
                      {list.isLoading && list.leads.length === 0 ? (
                        <SkeletonRows columns={tableColumns.length} />
                      ) : (
                        list.leads.map((lead) => (
                          <Tr key={lead.id} interactive onClick={() => void openLeadDetail(lead.id)} className="group">
                            {/* Name — a real button so the lead opens from the keyboard too; the row click is the mouse shortcut */}
                            <Td>
                              <span className="flex items-center gap-3">
                                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[13px] font-semibold text-brand-700 ring-1 ring-brand-100">{leadInitial(lead)}</span>
                                <button
                                  type="button"
                                  className="block max-w-[220px] truncate rounded font-medium text-navy-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
                                >
                                  {leadDisplayName(lead)}
                                </button>
                              </span>
                            </Td>

                            {/* Source */}
                            <Td>{lead.source_name || <span className="text-navy-400">—</span>}</Td>

                            {/* Branch */}
                            <Td className="capitalize">{lead.branch_name || <span className="text-navy-400">—</span>}</Td>

                            {/* Tags — e.g. ad campaign labels. Display only, no editing here. Wide screens only. */}
                            <Td className="hidden xl:table-cell">
                              {lead.tags && lead.tags.length > 0 ? (
                                <div className="flex max-w-[180px] flex-wrap gap-1">
                                  {lead.tags.slice(0, 2).map((tag) => <StatusPill key={tag} dot={false} size="sm">{tag}</StatusPill>)}
                                  {lead.tags.length > 2 && (
                                    <span title={lead.tags.slice(2).join(", ")}><StatusPill dot={false} size="sm">+{lead.tags.length - 2}</StatusPill></span>
                                  )}
                                </div>
                              ) : <span className="text-navy-400">—</span>}
                            </Td>

                            {/* WhatsApp: number + sent/not-sent label */}
                            <Td onClick={(e) => e.stopPropagation()}>
                              <WhatsAppCell phone={lead.phone} sent={lead.whatsapp_sent} />
                            </Td>

                            {/* Status — one colour-coded control, loading → success state, options from the API */}
                            <Td onClick={(e) => e.stopPropagation()}>
                              <LeadStatusSelect
                                status={lead.status}
                                statuses={statuses}
                                onChange={(value) => void handleStatusChange(lead.id, value)}
                                isUpdating={updatingStatusId === lead.id}
                                justUpdated={justUpdatedStatusId === lead.id}
                                label={leadDisplayName(lead, lead.id)}
                                locked={isLeadConverted(lead)}
                              />
                            </Td>

                            {/* Assigned — inline dropdown (admin/manager only) */}
                            {canManage && <Td onClick={(e) => e.stopPropagation()}>
                              <span className={updatingAssigneeId === lead.id ? "pointer-events-none inline-block opacity-50" : "inline-block"}>
                                <FilterSelect
                                  fit clearable label="Assign" className="w-auto"
                                  value={lead.assigned_to != null ? String(lead.assigned_to) : ""}
                                  onChange={(value) => void handleAssignChange(lead.id, value)}
                                  options={employees.map((emp) => ({ value: String(emp.id), label: emp.name }))}
                                />
                              </span>
                            </Td>}

                            {/* Created by — wide screens only */}
                            <Td className="hidden xl:table-cell">{lead.created_by_name || <span className="text-navy-400">—</span>}</Td>

                            {/* Created At — urgency colour for ageing new leads */}
                            <Td>
                              <span className={`text-[13px] tabular-nums ${createdAtClass(lead.created_at, lead.status)}`} title={formatCreatedAtFull(lead.created_at)}>
                                {formatCreatedAt(lead.created_at)}
                              </span>
                            </Td>

                            {/* Action */}
                            <Td align="center" className="sticky right-0 z-10 bg-white shadow-[-8px_0_8px_-8px_rgba(16,42,67,0.15)] transition-colors group-hover:bg-brand-50" onClick={(e) => e.stopPropagation()}>
                              {actionMenuFor(lead)}
                            </Td>
                          </Tr>
                        ))
                      )}
                    </tbody>
                  </Table>
                </TableWrap>
              </>
            )}
          </div>

          {!list.error && !list.isLoading && list.total > 0 && (
            <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5" aria-label="Leads pagination">
              <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{rangeStart}–{rangeEnd}</span> of <span className="font-medium text-navy-800">{list.total.toLocaleString()}</span> leads</p>
              <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                <button type="button" onClick={() => list.setPage(list.page - 1)} disabled={list.page === 1} aria-label="Previous page"
                  className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                </button>
                {pageItems(list.page, list.totalPages).map((item, index) => item === "…"
                  ? <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-navy-400">…</span>
                  : (
                    <button key={item} type="button" onClick={() => list.setPage(item)} aria-current={item === list.page ? "page" : undefined} aria-label={`Page ${item}`}
                      className={`flex size-9 items-center justify-center rounded-[10px] text-[13px] tabular-nums transition-colors sm:size-8 ${item === list.page ? "bg-brand-gradient font-semibold text-white shadow-brand" : "text-navy-600 hover:bg-white hover:text-navy-900 hover:shadow-card"}`}>
                      {item}
                    </button>
                  ))}
                <button type="button" onClick={() => list.setPage(list.page + 1)} disabled={list.page >= list.totalPages} aria-label="Next page"
                  className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            </nav>
          )}
        </Card>
      </div>

      {/* Full-screen loading overlay — appears while fetching lead data before the modal opens */}
      {loadingDetailId !== null && (
        <div role="status" aria-label="Loading lead" className="fixed inset-0 z-[1050] flex items-center justify-center bg-[rgba(17,18,20,0.45)] backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-3">
            <Spinner size="lg" />
            <span className="text-sm font-medium text-white/90">Loading lead…</span>
          </div>
        </div>
      )}

      {/* Lead detail modal — opened by clicking a lead row or card */}
      <LeadDetailModal
        leadId={detailLeadId}
        initialLead={preloadedLead}
        statuses={statuses}
        branches={branches}
        leadSources={leadSources}
        employees={employees}
        onClose={closeDetail}
        onConverted={(lead) => { closeDetail(); converter.openModal(lead.id, lead); }}
        onChanged={() => { void list.loadLeads(); }}
      />

      {/* Edit-only modal — opened via "Edit" in the action menu or "New Lead" */}
      <LeadModal
        leadId={openLeadId}
        isCreateOpen={isCreateOpen}
        statuses={statuses}
        branches={branches}
        leadSources={leadSources}
        employees={employees}
        onClose={() => { setOpenLeadId(null); setIsCreateOpen(false); }}
        onConverted={(lead) => { setOpenLeadId(null); setIsCreateOpen(false); converter.openModal(lead.id, lead); }}
        onDeleted={() => { void list.loadLeads(); }}
        onSaved={() => { void list.loadLeads(); }}
      />

      <ConvertLeadModal converter={converter} />
      <BulkAssignModal isOpen={isBulkAssignOpen} leadSources={leadSources} onClose={() => setIsBulkAssignOpen(false)} onDone={() => { void list.loadLeads(); }} />

      {ioDialog === "import" && (
        <LeadImportModal leadSources={leadSources} onClose={() => setIoDialog(null)} onImported={() => { list.setPage(1); void list.loadLeads(); }} />
      )}

      {/* Activity log modal */}
      {activityLogLeadId !== null && (() => {
        const lead = list.leads.find((l) => l.id === activityLogLeadId);
        const name = lead ? leadDisplayName(lead, lead.id) : `Lead #${activityLogLeadId}`;
        return (
          <LeadActivityLogModal
            leadId={activityLogLeadId}
            leadName={name}
            onSaved={() => setActivityLogLeadId(null)}
            onCancel={() => setActivityLogLeadId(null)}
          />
        );
      })()}

      {/* Follow-up modal */}
      {followupLeadId !== null && (() => {
        const lead = list.leads.find((l) => l.id === followupLeadId);
        const name = lead ? leadDisplayName(lead, lead.id) : `Lead #${followupLeadId}`;
        return (
          <LeadFollowupModal
            leadId={followupLeadId}
            leadName={name}
            onSaved={() => setFollowupLeadId(null)}
            onCancel={() => setFollowupLeadId(null)}
          />
        );
      })()}

      {ioDialog === "export" && (
        <LeadExportModal
          statuses={statuses}
          sources={leadSources}
          onClose={() => setIoDialog(null)}
          initial={{
            status: list.filters.status || undefined,
            source_id: list.filters.source_id !== "" ? list.filters.source_id : undefined,
            assigned_to: list.filters.assigned_to ? Number(list.filters.assigned_to) : undefined,
            date_from: list.filters.date_from || undefined,
            date_to: list.filters.date_to || undefined,
            search: list.search || undefined,
          }}
          extraFilterCount={[list.filters.assigned_to, list.search].filter(Boolean).length}
        />
      )}
    </div>
  );
}
