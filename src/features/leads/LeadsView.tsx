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
 * A lead opens as its own page (/dashboard/leads/{id}); LeadModal is the add / edit form.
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

import { MessageCircle, Phone } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { LeadSummaryStrip } from "@/features/leads/components/LeadSummaryStrip";
import { OwnerPicker } from "@/features/leads/components/OwnerPicker";
import LeadsMoreMenu from "@/features/leads/components/LeadsMoreMenu";
import LeadImportModal from "@/features/leads/components/LeadImportModal";
import LeadExportModal from "@/features/leads/components/LeadExportModal";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Input, Modal, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon, toast, Pager } from "@/components/ui";
import DateRangePicker from "@/components/DateRangePicker";
import type { FilterGroup } from "@/components/FilterPanel";
import { updateLead, deleteLead, bulkDeleteLeads, listLeadStatuses, type BulkDeleteLeadsFilters, type LeadStatus, type LeadStatusOption } from "@/features/leads/api/leads";
import LeadActionMenu from "@/features/leads/components/LeadActionMenu";
import AssignLeadModal from "@/features/leads/components/AssignLeadModal";
import LeadActivityLogModal from "@/features/leads/components/LeadActivityLogModal";
import LeadFollowupModal from "@/features/leads/components/LeadFollowupModal";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { listBranches, listLeadSources, type BranchOption, type LeadSource } from "@/features/contacts/api/contacts";

// ── Phone line under the name: number, and whether the WhatsApp welcome went out ──

function PhoneLine({ phone, sent }: { phone: string | null; sent: boolean }) {
  if (!phone) return <span className="text-navy-400">No phone</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="tabular-nums">{phone}</span>
      <span
        title={sent ? "WhatsApp message sent" : "WhatsApp message not sent"}
        className={`inline-flex items-center gap-0.5 rounded px-1 text-[11px] font-medium ${sent ? "bg-success-50 text-success-600" : "bg-navy-100 text-navy-500"}`}
      >
        <MessageCircle aria-hidden="true" className="size-3" />
        <span className="sr-only">WhatsApp </span>{sent ? "Sent" : "Not sent"}
      </span>
    </span>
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


/** "1 Dec 2026 – 18 Dec 2026" from two YYYY-MM-DD keys; either side may be empty. */
function dateRangeText(from: string, to: string) {
  const show = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  };
  if (from && to) return from === to ? show(from) : `${show(from)} – ${show(to)}`;
  return from ? `from ${show(from)}` : `until ${show(to)}`;
}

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
  // Bumped after a change in a row, so the summary strip refetches its counts.
  const [summaryKey, setSummaryKey] = useState(0);
  const [openLeadId, setOpenLeadId] = useState<number | null>(null);
  const router = useRouter();
  // A lead opens as its own page, like a contact, quote or sale.
  const openLeadDetail = (leadId: number) => router.push(`/dashboard/leads/${leadId}`);

  // Old links (/dashboard/leads?lead=42, from notifications and other screens) go to the lead's page.
  const searchParams = useSearchParams();
  const linkedLead = searchParams.get("lead");
  useEffect(() => {
    const id = Number(linkedLead);
    if (linkedLead && Number.isInteger(id) && id > 0) router.replace(`/dashboard/leads/${id}`);
  }, [linkedLead, router]);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isBulkAssignOpen, setIsBulkAssignOpen] = useState(false);
  const [ioDialog, setIoDialog] = useState<"import" | "export" | null>(null);

  // Inline update tracking: which row is mid-request, and which one just
  // succeeded (briefly shows a checkmark instead of the spinner).
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [justUpdatedStatusId, setJustUpdatedStatusId] = useState<number | null>(null);
  const [updatingAssigneeId, setUpdatingAssigneeId] = useState<number | null>(null);
  /** The lead whose "Assign to…" list is open (phones). */
  const [assignLeadId, setAssignLeadId] = useState<number | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // App-wide toasts (sonner): failures show as errors, the bulk delete result as success.
  const showToast = (msg: string, tone: "error" | "success" = "error") => (tone === "error" ? toast.error(msg) : toast.success(msg));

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
      ? [
          { key: "assigned_to", label: "Assigned to", value: list.filters.assigned_to, options: employees.map((emp) => ({ value: String(emp.id), label: emp.name })) },
          { key: "created_by", label: "Created by", value: list.filters.created_by, options: employees.map((emp) => ({ value: String(emp.id), label: emp.name })) },
        ]
      : []),
  ];

  // One chip per active filter, under the toolbar, so a filter that is on can never go unnoticed (the list
  // also remembers its filters when you come back to it). Tap a chip to remove just that filter.
  const filterChips = [
    ...filterGroups
      .filter((group) => group.value)
      .map((group) => ({ key: group.key, label: group.label, value: group.options.find((option) => option.value === group.value)?.label ?? group.value })),
    ...(list.filters.date_from || list.filters.date_to
      ? [{ key: "date", label: "Created", value: dateRangeText(list.filters.date_from, list.filters.date_to) }]
      : []),
  ];

  // When the list is filtered by who added the lead, the count above the list says so ("23 leads created by Ahmed").
  const createdByName = list.filters.created_by ? employees.find((emp) => String(emp.id) === list.filters.created_by)?.name ?? "" : "";

  function handleFilterMenuChange(key: string, value: string) {
    if (key === "date") { list.setDateRange("", ""); return; }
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
      setSummaryKey((k) => k + 1);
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
      toast.success(assigned_to == null ? "Lead unassigned." : "Lead assigned.");
      void list.loadLeads();
      setSummaryKey((k) => k + 1);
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
      toast.success("Lead deleted.");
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
      created_by: f.created_by ? Number(f.created_by) : undefined,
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
      showToast(`Deleted ${deleted} ${deleted === 1 ? "lead" : "leads"}.`, "success");
      void list.loadLeads();
    } catch (caught) {
      setBulkDeleteError(caught instanceof Error ? caught.message : "Could not delete the leads. Please try again.");
    } finally {
      setBulkDeleting(false);
    }
  }

  // Five columns, each holding one idea (who, where from, where it stands, who owns it, how old), so nothing is cut off.
  const tableColumns = ["Lead", "Source", "Status", ...(canManage ? ["Owner"] : []), "Added"];
  const showEmpty = !list.isLoading && list.leads.length === 0;

  /** The action menu for one lead — the same menu in the table row and the phone card. */
  const actionMenuFor = (lead: (typeof list.leads)[number]) => (
    <LeadActionMenu
      lead={lead}
      onEdit={() => setOpenLeadId(lead.id)}
      onActivityLog={() => setActivityLogLeadId(lead.id)}
      onFollowup={() => setFollowupLeadId(lead.id)}
      onConvert={() => converter.openModal(lead.id, lead)}
      onAssign={canManage ? () => setAssignLeadId(lead.id) : undefined}
      onDelete={canManage ? handleDeleteLead : undefined}
    />
  );

  const filtered = list.hasFilters || !!list.submittedSearch;

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      {/* aria-live region — announces async feedback to screen readers */}

      {/* Bulk delete confirmation — shows the live count of leads the current filters match */}
      {/* Phones: "Assign to…" in the ⋮ menu opens this list. */}
      <AssignLeadModal
        open={assignLeadId !== null}
        leadName={(() => { const l = list.leads.find((x) => x.id === assignLeadId); return l ? leadDisplayName(l, l.id) : ""; })()}
        currentId={list.leads.find((x) => x.id === assignLeadId)?.assigned_to ?? null}
        employees={employees}
        busy={assignLeadId !== null && updatingAssigneeId === assignLeadId}
        onPick={(id) => {
          const leadId = assignLeadId;
          setAssignLeadId(null);
          if (leadId !== null) void handleAssignChange(leadId, id == null ? "" : String(id));
        }}
        onClose={() => setAssignLeadId(null)}
      />

      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        busy={bulkDeleting}
        size="sm"
        placement="center"
        title={`Delete ${bulkDeleteCount.toLocaleString()} ${bulkDeleteCount === 1 ? "lead" : "leads"}?`}
        description="This removes every lead that matches the current filters and search. The leads are hidden from the list. This cannot be undone from this page."
        footer={<>
          <Button onClick={() => setBulkDeleteOpen(false)} disabled={bulkDeleting}>Cancel</Button>
          <Button variant="danger" onClick={() => void confirmBulkDelete()} loading={bulkDeleting} disabled={bulkDeleteCount === 0}>{bulkDeleting ? "Deleting…" : "Delete leads"}</Button>
        </>}
      >
        {bulkDeleteError ? <p role="alert" className="text-sm text-danger-600">{bulkDeleteError}</p> : null}
      </Modal>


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
              : <><span className="font-medium text-navy-800">{list.total.toLocaleString()}</span> {createdByName ? `${list.total === 1 ? "lead" : "leads"} created by ${createdByName}` : filtered ? "matching leads" : list.total === 1 ? "lead" : "leads"}</>}
          </p>
          <div className="ml-auto flex items-center gap-2">
            {/* Import, export and bulk assign: admin/manager + fine-grained permission. */}
            {(canImport || canExport || canAssign) && (
              <LeadsMoreMenu
                onImport={canImport ? () => setIoDialog("import") : undefined}
                onExport={canExport ? () => setIoDialog("export") : undefined}
                onBulkAssign={canAssign ? () => setIsBulkAssignOpen(true) : undefined}
              />
            )}
            {canCreate && <Button variant="primary" onClick={() => setIsCreateOpen(true)} leadingIcon={PLUS_ICON} compactOnPhone>Add lead</Button>}
          </div>
        </div>

        <LeadSummaryStrip
          reloadKey={summaryKey}
          status={list.filters.status}
          onStatusChange={(value) => list.changeFilter("status", value)}
          showUnassigned={canManage}
        />

        <Card padded={false} accent aria-label="Lead list" className="flex min-w-0 flex-col overflow-visible">
          {/* Toolbar: search + filters — same row structure as the Contacts screen */}
          {/* Phone and tablet: search and Filter share the first row, the Created range sits under them. From lg up it is one line. */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-navy-100 p-3 sm:gap-3 sm:p-4 lg:flex lg:justify-between">
            <form onSubmit={(e) => e.preventDefault()} role="search" className="min-w-0 lg:w-72">
              <Input
                id="leads-search" type="search" aria-label="Search leads" autoComplete="off"
                value={list.search} onChange={(e) => list.setSearch(e.target.value)}
                placeholder="Search leads"
                leading={<UiIcon name="search" className="size-4" />}
              />
            </form>

            <div className="contents lg:flex lg:items-center lg:gap-2">
              <div className="col-span-2 row-start-2 min-w-0 lg:col-auto lg:row-auto">
              <DateRangePicker
                label="Created" bare
                from={list.filters.date_from} to={list.filters.date_to}
                onChange={list.setDateRange}
                emptyLabel="All time"
                className="w-auto"
              />
              </div>
              <div className="col-start-2 row-start-1 lg:col-auto lg:row-auto">
              <LeadsFilterMenu
                groups={filterGroups}
                onChange={handleFilterMenuChange}
                onClear={list.clearFilters}
                onDeleteMatching={canManage ? () => { setBulkDeleteError(""); setBulkDeleteOpen(true); } : undefined}
                deleteDisabled={bulkDeleteDisabled}
              />
              </div>
            </div>
          </div>

          {filterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-navy-100 bg-navy-50/50 px-4 py-2.5" aria-label="Active filters">
              {filterChips.map((chip) => (
                <button key={chip.key} type="button" onClick={() => handleFilterMenuChange(chip.key, "")} aria-label={`Remove ${chip.label} filter: ${chip.value}`}
                  className="inline-flex h-7 items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 pl-3 pr-2 text-xs font-medium text-brand-800 transition-colors hover:bg-brand-100">
                  <span className="text-brand-600">{chip.label}</span>
                  {chip.value}
                  {/* The total is for every filter together, so it only belongs on this chip when it is the only one. */}
                  {chip.key === "created_by" && filterChips.length === 1 && !list.isLoading && !list.error && (
                    <span className="rounded-full bg-white px-1.5 text-[11px] tabular-nums text-brand-700" aria-label={`${list.total} leads`}>{list.total.toLocaleString()}</span>
                  )}
                  <UiIcon name="close" className="size-3" />
                </button>
              ))}
              <button type="button" onClick={list.clearFilters} className="px-2 text-xs font-medium text-navy-500 transition-colors hover:text-navy-900">Clear all</button>
            </div>
          )}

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
                      isStatusUpdating={updatingStatusId === lead.id}
                      statusJustUpdated={justUpdatedStatusId === lead.id}
                      isAssigneeUpdating={updatingAssigneeId === lead.id}
                      onOpen={() => void openLeadDetail(lead.id)}
                      onStatusChange={(value) => void handleStatusChange(lead.id, value)}
                      actionMenu={actionMenuFor(lead)}
                    />
                  ))}
                </ul>

                {/* Tablet and up: the table */}
                <TableWrap className="hidden w-full min-w-0 md:block">
                  <Table className="min-w-[760px]" aria-busy={list.isLoading}>
                    <THead>
                      <tr>
                        {tableColumns.map((column) => <Th key={column}>{column}</Th>)}
                        <Th className="w-px"><span className="sr-only">Actions</span></Th>
                      </tr>
                    </THead>
                    <tbody>
                      {list.isLoading && list.leads.length === 0 ? (
                        <SkeletonRows columns={tableColumns.length} />
                      ) : (
                        list.leads.map((lead) => (
                          <Tr key={lead.id} interactive onClick={() => void openLeadDetail(lead.id)} className="group">
                            {/* Lead: who, and how to reach them. The name is a real button so the lead opens from the keyboard too. */}
                            <Td className="py-3">
                              <span className="flex items-center gap-3">
                                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[13px] font-semibold text-brand-700 ring-1 ring-brand-100">{leadInitial(lead)}</span>
                                <span className="min-w-0">
                                  <button
                                    type="button"
                                    className="block max-w-[16rem] truncate rounded text-left font-medium text-navy-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
                                  >
                                    {leadDisplayName(lead)}
                                  </button>
                                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-navy-500">
                                    <PhoneLine phone={lead.phone} sent={lead.whatsapp_sent} />
                                    {lead.tags?.slice(0, 2).map((tag) => <StatusPill key={tag} dot={false} size="sm">{tag}</StatusPill>)}
                                    {lead.tags && lead.tags.length > 2 && <span title={lead.tags.slice(2).join(", ")}><StatusPill dot={false} size="sm">+{lead.tags.length - 2}</StatusPill></span>}
                                  </span>
                                </span>
                              </span>
                            </Td>

                            {/* Source, with the branch under it */}
                            <Td className="py-3">
                              <span className="block whitespace-nowrap text-navy-800">{lead.source_name || <span className="text-navy-400">No source</span>}</span>
                              <span className="block whitespace-nowrap text-xs capitalize text-navy-500">{lead.branch_name || "No branch"}</span>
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

                            {/* Owner — the chip is the control (admin/manager only) */}
                            {canManage && <Td onClick={(e) => e.stopPropagation()}>
                              <OwnerPicker
                                ownerId={lead.assigned_to ?? null}
                                ownerName={lead.assigned_name}
                                people={employees}
                                busy={updatingAssigneeId === lead.id}
                                label={`Owner of ${leadDisplayName(lead, lead.id)}`}
                                onChange={(id) => void handleAssignChange(lead.id, id == null ? "" : String(id))}
                              />
                            </Td>}

                            {/* Added: age, coloured when a new lead is getting old, and who added it */}
                            <Td className="py-3">
                              <span className={`block whitespace-nowrap text-[13px] tabular-nums ${createdAtClass(lead.created_at, lead.status)}`} title={formatCreatedAtFull(lead.created_at)}>
                                {formatCreatedAt(lead.created_at)}
                              </span>
                              {lead.created_by_name && <span className="block max-w-[9rem] truncate text-xs text-navy-500">by {lead.created_by_name}</span>}
                            </Td>

                            {/* Action */}
                            <Td align="right" className="w-px py-1.5" onClick={(e) => e.stopPropagation()}>
                              <span className="flex items-center justify-end gap-0.5">
                                {lead.phone && (
                                  <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${leadDisplayName(lead, lead.id)}`} title="Call"
                                    className="tap-square inline-flex size-9 items-center justify-center rounded-control text-navy-500 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:size-8">
                                    <Phone aria-hidden="true" className="size-4" />
                                  </a>
                                )}
                                {actionMenuFor(lead)}
                              </span>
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
            <Pager page={list.page} pageSize={PAGE_SIZE} total={list.total} noun="leads" onPage={list.setPage} label="Leads pagination" />
          )}
        </Card>
      </div>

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
            created_by: list.filters.created_by ? Number(list.filters.created_by) : undefined,
            date_from: list.filters.date_from || undefined,
            date_to: list.filters.date_to || undefined,
            search: list.search || undefined,
          }}
          extraFilterCount={[list.filters.assigned_to, list.filters.created_by, list.search].filter(Boolean).length}
        />
      )}
    </div>
  );
}
