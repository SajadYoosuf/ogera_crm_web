"use client";

/**
 * LeadsView — the main client component for the /leads route.
 *
 * Layout by screen size:
 *   phone (< md)    — one card per lead (LeadCard); the table is hidden
 *   tablet (md–xl)  — the table, with the lower-priority columns (tags, created by) hidden
 *   desktop (xl+)   — the full table
 *
 * Styling matches the Contacts screen (same header, card and table language):
 * white sticky header, rounded card, #F7F7F9 table head, sticky Action column.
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
import { useLeadsList, type LeadFilters } from "@/features/leads/hooks/useLeadsList";
import { useLeadConvert } from "@/features/leads/hooks/useLeadConvert";
import { useDialog } from "@/features/leads/hooks/useDialog";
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
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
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

// ── Helpers ───────────────────────────────────────────────────────────────────

// ── WhatsApp cell: phone number + sent/not-sent indicator ─────────────────────

function WhatsAppCell({ phone, sent }: { phone: string | null; sent: boolean }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="truncate tabular-nums text-[#3A3E4A]">{phone || <span className="text-[#8A8F9C]">—</span>}</span>
      {sent ? (
        <span title="WhatsApp sent" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-1.5 py-[1px] text-[11px] font-semibold text-green-700">
          <svg className="h-2.5 w-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m5 12 5 5L20 7" />
          </svg>
          Sent
        </span>
      ) : (
        <span title="WhatsApp not sent" className="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-1.5 py-[1px] text-[11px] font-semibold text-gray-500">Not sent</span>
      )}
    </div>
  );
}

// ── Skeleton loading rows / cards ─────────────────────────────────────────────

function SkeletonRows({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} className="border-t border-[#EFEFF2]">
          {Array.from({ length: columns }).map((__, col) => (
            <td key={col} className="px-3 py-3.5">
              <div className="h-3.5 w-20 rounded-md bg-[#ECECF0] animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function SkeletonCards() {
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => (
        <li key={i} className="space-y-3 px-4 py-4">
          <div className="h-4 w-40 rounded-md bg-[#ECECF0] animate-pulse" />
          <div className="h-3.5 w-28 rounded-md bg-[#ECECF0] animate-pulse" />
          <div className="h-9 w-full rounded-md bg-[#ECECF0] animate-pulse" />
        </li>
      ))}
    </>
  );
}

// ── Error / empty states ──────────────────────────────────────────────────────

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      </span>
      <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">Unable to load leads</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">{message}</p>
      <button type="button" onClick={onRetry} className="mt-5 inline-flex h-11 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">Try again</button>
    </div>
  );
}

function EmptyState({ hasFilters, onClear, onCreate }: { hasFilters: boolean; onClear: () => void; onCreate: () => void }) {
  return (
    <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F5EE] text-[#0E4D3A]">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
      </span>
      <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">{hasFilters ? "No matches found" : "No leads yet"}</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">
        {hasFilters ? "Try a different search term or adjust your filters." : "Add your first lead to get started."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        {hasFilters
          ? <button type="button" onClick={onClear} className="inline-flex h-11 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">Clear filters</button>
          : <button type="button" onClick={onCreate} className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0E4D3A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">Add your first lead</button>}
      </div>
    </div>
  );
}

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
  const bulkDeleteRef = useDialog<HTMLElement>(() => { if (!bulkDeleting) setBulkDeleteOpen(false); }, { active: bulkDeleteOpen, busy: bulkDeleting });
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

  return (
    <div className="flex min-h-full flex-col bg-[#F3F6F4]">
      {/* aria-live region — announces async feedback to screen readers */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{updateError}</div>

      {/* Bulk delete confirmation — shows the live count of leads the current filters match */}
      {bulkDeleteOpen && (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget && !bulkDeleting) setBulkDeleteOpen(false); }}
        >
          <section ref={bulkDeleteRef} tabIndex={-1} className="w-full max-w-md rounded-2xl bg-white shadow-2xl outline-none" role="dialog" aria-modal="true" aria-labelledby="bulk-delete-title">
            <div className="p-6">
              <h2 id="bulk-delete-title" className="text-lg font-bold text-[#0a192f]">Delete {bulkDeleteCount.toLocaleString()} {bulkDeleteCount === 1 ? "lead" : "leads"}?</h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                This removes every lead that matches the current filters and search. The leads are hidden from the list. This cannot be undone from this page.
              </p>
              {bulkDeleteError && <p role="alert" className="mt-3 text-sm text-red-600">{bulkDeleteError}</p>}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-6 py-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setBulkDeleteOpen(false)} disabled={bulkDeleting} className="h-11 rounded-xl px-4 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-60 sm:h-auto sm:py-2.5">Cancel</button>
              <button type="button" onClick={() => void confirmBulkDelete()} disabled={bulkDeleting || bulkDeleteCount === 0} className="h-11 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 sm:h-auto sm:py-2.5">
                {bulkDeleting ? "Deleting…" : "Delete leads"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Toast banner for inline update failures */}
      {updateError && (
        <div role="alert" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl bg-[#0a192f] px-4 py-3 text-sm text-white shadow-xl">
          <svg className="h-4 w-4 shrink-0 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
          </svg>
          <span className="min-w-0 flex-1">{updateError}</span>
          <button onClick={() => setUpdateError(null)} className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white" aria-label="Dismiss">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {/* Phones: row 1 holds the title, level with the menu button; row 2 holds the actions, right-aligned. */}
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.01em] text-[#1A1C21] sm:truncate sm:text-[26px]">Leads</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          {/* Import and export gates: admin/manager + fine-grained permission. */}
          {(canImport || canExport) && <LeadsMoreMenu onImport={canImport ? () => setIoDialog("import") : undefined} onExport={canExport ? () => setIoDialog("export") : undefined} />}
          {canAssign && <button
            type="button" onClick={() => setIsBulkAssignOpen(true)} aria-label="Bulk assign leads"
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#0E4D3A] px-3 text-sm font-medium text-[#0E4D3A] transition-colors hover:bg-[#0E4D3A]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] sm:h-10 sm:px-4"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className="hidden lg:inline">Bulk Assign</span>
          </button>}
          {canCreate && <button type="button" aria-label="Add Lead" onClick={() => setIsCreateOpen(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0E7A4F] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] sm:h-10 sm:px-4">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            <span className="hidden lg:inline">Add Lead</span>
          </button>}
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <section aria-label="Lead list" className="flex min-w-0 flex-col rounded-[20px] border border-[#E6EBE8] bg-white">
          {/* Toolbar: search + filters — same row structure as the Contacts screen */}
          <div className="flex flex-col gap-3 border-b border-[#EEF2EF] p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-full min-w-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <form onSubmit={(e) => e.preventDefault()} role="search" className="relative flex w-full sm:w-auto">
                <label className="sr-only" htmlFor="leads-search">Search leads</label>
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.75" cy="10.75" r="6.25" /><path d="m16 16 4.25 4.25" /></svg>
                <input
                  id="leads-search" type="search" value={list.search} onChange={(e) => list.setSearch(e.target.value)}
                  placeholder="Search by name, phone…" autoComplete="off"
                  className="h-11 w-full rounded-full border border-transparent bg-[#F1F4F2] pl-10 pr-4 text-base text-[#1A1C21] outline-none focus:outline-2 focus:outline-[#0E4D3A] sm:h-[38px] sm:w-[260px] sm:text-sm"
                />
              </form>
            </div>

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

          <div className="min-w-0 overflow-hidden rounded-b-[20px]">
            {list.error ? (
              <ErrorState message={list.error} onRetry={() => void list.loadLeads()} />
            ) : showEmpty ? (
              <EmptyState hasFilters={list.hasFilters || !!list.search} onClear={list.clearFilters} onCreate={() => setIsCreateOpen(true)} />
            ) : (
              <>
                {/* Phones: one card per lead */}
                <ul className="divide-y divide-[#EFEFF2] md:hidden" aria-label="Leads" aria-busy={list.isLoading}>
                  {list.isLoading ? <SkeletonCards /> : list.leads.map((lead) => (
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
                <div className="hidden w-full min-w-0 overflow-x-auto md:block">
                  <table className="w-max min-w-full border-collapse text-base [&_td]:whitespace-nowrap" aria-busy={list.isLoading}>
                    <thead className="border-b border-[#EEF2EF] bg-white text-left text-xs font-semibold uppercase tracking-wide text-[#8A8F9C]">
                      <tr>
                        {tableColumns.map((column) => (
                          <th key={column} scope="col" className={`px-3 py-3 font-semibold whitespace-nowrap ${WIDE_ONLY_COLUMNS.has(column) ? "hidden xl:table-cell" : ""}`}>{column}</th>
                        ))}
                        <th scope="col" className="sticky right-0 z-10 bg-white px-4 py-3 text-center font-semibold shadow-[-8px_0_8px_-8px_rgba(16,24,40,0.18)]">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.isLoading ? (
                        <SkeletonRows columns={tableColumns.length} />
                      ) : (
                        list.leads.map((lead) => (
                          <tr
                            key={lead.id}
                            onClick={() => void openLeadDetail(lead.id)}
                            className="group cursor-pointer border-t border-[#F0F3F1] transition-colors hover:bg-[#F4FBF7] [&_td]:py-3"
                          >
                            {/* Name — a real button so the lead opens from the keyboard too; the row click is the mouse shortcut */}
                            <td className="px-3">
                              <span className="flex items-center gap-3">
                              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E7F5EE] text-xs font-bold text-[#0E7A4F]">{leadDisplayName(lead).trim().charAt(0).toUpperCase() || "?"}</span>
                              <button
                                type="button"
                                className="block max-w-[220px] truncate rounded font-semibold text-[#1A1C21] underline decoration-transparent decoration-2 underline-offset-2 transition-colors hover:text-[#0E4D3A] hover:decoration-[#0E4D3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
                              >
                                {leadDisplayName(lead)}
                              </button>
                              </span>
                            </td>

                            {/* Source */}
                            <td className="px-3">
                              {lead.source_name
                                ? <span className="inline-flex items-center rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-semibold text-[#1D5BBF]">{lead.source_name}</span>
                                : <span className="text-[#8A8F9C]">—</span>}
                            </td>

                            {/* Branch */}
                            <td className="whitespace-nowrap px-3 capitalize text-[#3A3E4A]">{lead.branch_name || <span className="text-[#8A8F9C]">—</span>}</td>

                            {/* Tags — e.g. ad campaign labels. Display only, no editing here. Wide screens only. */}
                            <td className="hidden px-3 xl:table-cell">
                              {lead.tags && lead.tags.length > 0 ? (
                                <div className="flex max-w-[180px] flex-wrap gap-1">
                                  {lead.tags.slice(0, 2).map((tag) => (
                                    <span key={tag} className="inline-flex items-center truncate rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[#4B5060]">{tag}</span>
                                  ))}
                                  {lead.tags.length > 2 && (
                                    <span title={lead.tags.slice(2).join(", ")} className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[#4B5060]">+{lead.tags.length - 2}</span>
                                  )}
                                </div>
                              ) : <span className="text-[#8A8F9C]">—</span>}
                            </td>

                            {/* WhatsApp: number + sent/not-sent label */}
                            <td className="px-3" onClick={(e) => e.stopPropagation()}>
                              <WhatsAppCell phone={lead.phone} sent={lead.whatsapp_sent} />
                            </td>

                            {/* Status — one colour-coded control, loading → success state, options from the API */}
                            <td className="px-3" onClick={(e) => e.stopPropagation()}>
                              <LeadStatusSelect
                                status={lead.status}
                                statuses={statuses}
                                onChange={(value) => void handleStatusChange(lead.id, value)}
                                isUpdating={updatingStatusId === lead.id}
                                justUpdated={justUpdatedStatusId === lead.id}
                                label={leadDisplayName(lead, lead.id)}
                                locked={isLeadConverted(lead)}
                              />
                            </td>

                            {/* Assigned — inline dropdown (admin/manager only) */}
                            {canManage && <td className="px-3" onClick={(e) => e.stopPropagation()}>
                              <span className={updatingAssigneeId === lead.id ? "pointer-events-none inline-block opacity-50" : "inline-block"}>
                                <FilterSelect
                                  fit clearable label="Assign" className="w-auto"
                                  value={lead.assigned_to != null ? String(lead.assigned_to) : ""}
                                  onChange={(value) => void handleAssignChange(lead.id, value)}
                                  options={employees.map((emp) => ({ value: String(emp.id), label: emp.name }))}
                                />
                              </span>
                            </td>}

                            {/* Created by — wide screens only */}
                            <td className="hidden whitespace-nowrap px-3 text-[#3A3E4A] xl:table-cell">{lead.created_by_name || <span className="text-[#8A8F9C]">—</span>}</td>

                            {/* Created At — urgency colour for ageing new leads */}
                            <td className="px-3">
                              <span className={`text-xs tabular-nums ${createdAtClass(lead.created_at, lead.status)}`} title={formatCreatedAtFull(lead.created_at)}>
                                {formatCreatedAt(lead.created_at)}
                              </span>
                            </td>

                            {/* Action */}
                            <td className="sticky right-0 z-10 bg-white px-3 text-center transition-colors group-hover:bg-[#F4FBF7] shadow-[-8px_0_8px_-8px_rgba(16,24,40,0.18)]" onClick={(e) => e.stopPropagation()}>
                              {actionMenuFor(lead)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {!list.isLoading && list.total > 0 && (
            <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2EF] px-3 py-3 sm:px-4 sm:py-3.5" aria-label="Leads pagination">
              <p className="text-sm text-[#3A3E4A]">Page {list.page} of {list.totalPages} · {list.total.toLocaleString()} leads</p>
              <div className="flex items-center gap-1.5">
                <button onClick={() => list.setPage(list.page - 1)} disabled={list.page === 1} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#E6EBE8] bg-white px-4 text-[13px] font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9">
                  Previous
                </button>
                <button onClick={() => list.setPage(list.page + 1)} disabled={list.page >= list.totalPages} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#0E7A4F] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9">
                  Next
                </button>
              </div>
            </nav>
          )}
        </section>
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
