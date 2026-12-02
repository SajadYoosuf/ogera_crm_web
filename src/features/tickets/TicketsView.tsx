"use client";

import { useEffect, useRef, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useTicketsList } from "./hooks/useTicketsList";
import { TicketStatusPill, TicketPriorityPill, SlaBreachDot } from "./components/TicketStatusPill";
import NewTicketModal from "./components/NewTicketModal";
import TicketDetailModal from "./components/TicketDetailModal";
import type { TicketPriority, TicketStatus } from "./api/tickets";

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}

// ── Skeletons ─────────────────────────────────────────────────────────────────

function SkeletonRows({ cols }: { cols: number }) {
  return (
    <>
      {Array.from({ length: 8 }).map((_, i) => (
        <tr key={i} className="border-t border-[#EFEFF2]">
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c} className="px-3 py-3.5">
              <div className="h-3.5 w-20 rounded-md bg-[#ECECF0] animate-pulse" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// ── Empty / Error ─────────────────────────────────────────────────────────────

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      </span>
      <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">Unable to load tickets</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">{message}</p>
      <button type="button" onClick={onRetry} className="mt-5 inline-flex h-11 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5]">Try again</button>
    </div>
  );
}

function EmptyState({ hasFilters, onClear, onCreate }: { hasFilters: boolean; onClear: () => void; onCreate: () => void }) {
  return (
    <div role="status" className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F5EE] text-[#0E4D3A]">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 12l2 2 4-4"/><path d="M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z"/></svg>
      </span>
      <h2 className="mt-4 text-[15px] font-bold tracking-tight text-[#1A1C21]">{hasFilters ? "No matches found" : "No tickets yet"}</h2>
      <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-[#6B7080]">
        {hasFilters ? "Try a different search or clear your filters." : "Open a ticket to log a customer issue and track it to resolution."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5">
        {hasFilters
          ? <button type="button" onClick={onClear} className="inline-flex h-11 items-center justify-center rounded-lg border border-[#E1E1E6] bg-white px-4 text-[13px] font-semibold text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5]">Clear filters</button>
          : <button type="button" onClick={onCreate} className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0E4D3A] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F]">Open first ticket</button>}
      </div>
    </div>
  );
}

// ── Status filter chips ───────────────────────────────────────────────────────

const STATUS_CHIPS: { value: TicketStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

// ── Main component ────────────────────────────────────────────────────────────

export default function TicketsView() {
  const { token, user } = useAuth();
  const canManage = isLeadHead(user);
  const list = useTicketsList();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [openTicketId, setOpenTicketId] = useState<number | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  }

  useEffect(() => {
    if (!token || !canManage) return;
    listAllEmployees(token)
      .then(({ employees: all }) => setEmployees(all.filter((e) => e.is_active !== false)))
      .catch(() => {});
  }, [token, canManage]);

  const tableColumns = [
    "Number", "Subject", "Contact", "Priority", "Status",
    ...(canManage ? ["Assigned"] : []),
    "Age",
  ];

  const showEmpty = !list.isLoading && list.tickets.length === 0;

  return (
    <div className="flex min-h-full flex-col bg-[#F4FBF7]">
      {/* sr-only live region */}
      <div role="status" aria-live="polite" aria-atomic className="sr-only">{toast}</div>

      {/* Toast */}
      {toast && (
        <div role="alert" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl bg-[#0a192f] px-4 py-3 text-sm text-white shadow-xl">
          <span className="min-w-0 flex-1">{toast}</span>
          <button onClick={() => setToast(null)} className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-md opacity-80 hover:opacity-100" aria-label="Dismiss">
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {/* Top bar */}
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.01em] text-[#1A1C21] sm:truncate sm:text-[26px]">Support Tickets</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <button
            type="button"
            onClick={() => setIsNewOpen(true)}
            aria-label="New Ticket"
            className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#0E4D3A] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#0B3E2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] sm:h-10 sm:px-4"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            <span className="hidden lg:inline">New Ticket</span>
          </button>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <section aria-label="Ticket inbox" className="flex min-w-0 flex-col rounded-[14px] border border-[#E7E7EA] bg-white">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-[#EFEFF2] p-3 sm:p-4">
            {/* Search */}
            <div className="flex flex-wrap items-center gap-3">
              <form
                onSubmit={(e) => { e.preventDefault(); list.submitSearch(list.search); }}
                role="search"
                className="relative flex w-full sm:w-auto"
              >
                <label className="sr-only" htmlFor="tickets-search">Search tickets</label>
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.75" cy="10.75" r="6.25" /><path d="m16 16 4.25 4.25" /></svg>
                <input
                  id="tickets-search"
                  type="search"
                  value={list.search}
                  onChange={(e) => list.setSearch(e.target.value)}
                  onBlur={() => list.submitSearch(list.search)}
                  placeholder="Search by number, subject…"
                  autoComplete="off"
                  className="h-11 w-full rounded-[8px] border border-[#E1E1E6] bg-white pl-9 pr-3 text-base text-[#1A1C21] outline-none focus:outline-2 focus:outline-[#0E4D3A] sm:h-[38px] sm:w-[260px] sm:text-sm"
                />
              </form>

              {/* Priority filter */}
              <select
                aria-label="Filter by priority"
                value={list.filters.priority}
                onChange={(e) => list.changeFilter("priority", e.target.value as TicketPriority | "")}
                className="h-11 rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-sm text-[#3A3E4A] outline-none focus:outline-2 focus:outline-[#0E4D3A] sm:h-[38px]"
              >
                <option value="">All priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              {/* Assignee filter (managers only) */}
              {canManage && (
                <select
                  aria-label="Filter by assignee"
                  value={String(list.filters.assignee_id)}
                  onChange={(e) => list.changeFilter("assignee_id", e.target.value ? Number(e.target.value) : "")}
                  className="h-11 rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-sm text-[#3A3E4A] outline-none focus:outline-2 focus:outline-[#0E4D3A] sm:h-[38px]"
                >
                  <option value="">All agents</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={String(emp.id)}>{emp.name}</option>
                  ))}
                </select>
              )}

              {list.hasFilters && (
                <button
                  type="button"
                  onClick={list.clearFilters}
                  className="h-11 rounded-[8px] border border-[#E1E1E6] px-3 text-sm font-medium text-[#6B7080] hover:bg-[#F3F4F6] sm:h-[38px]"
                >
                  Clear filters
                </button>
              )}
            </div>

            {/* Status chips */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
              {STATUS_CHIPS.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={list.filters.status === chip.value}
                  onClick={() => list.changeFilter("status", chip.value)}
                  className={`h-8 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    list.filters.status === chip.value
                      ? "bg-[#0E4D3A] text-white"
                      : "bg-[#F3F4F6] text-[#4B5060] hover:bg-[#E7F5EE] hover:text-[#0E4D3A]"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="min-w-0 overflow-hidden rounded-b-[14px]">
            {list.error ? (
              <ErrorState message={list.error} onRetry={() => void list.loadTickets()} />
            ) : showEmpty ? (
              <EmptyState
                hasFilters={list.hasFilters || !!list.submittedSearch}
                onClear={list.clearFilters}
                onCreate={() => setIsNewOpen(true)}
              />
            ) : (
              <div className="w-full overflow-x-auto">
                <table className="w-max min-w-full border-collapse text-sm [&_td]:whitespace-nowrap" aria-busy={list.isLoading}>
                  <thead className="bg-[#F7F7F9] text-left text-xs font-medium text-[#4B5060]">
                    <tr>
                      {tableColumns.map((col) => (
                        <th key={col} scope="col" className="px-3 py-3 font-medium whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {list.isLoading ? (
                      <SkeletonRows cols={tableColumns.length} />
                    ) : (
                      list.tickets.map((ticket) => (
                        <tr
                          key={ticket.id}
                          onClick={() => setOpenTicketId(ticket.id)}
                          className="group cursor-pointer border-t border-[#EFEFF2] transition-colors hover:bg-[#FAFAFB] [&_td]:py-3.5"
                        >
                          {/* Number */}
                          <td className="px-3">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-semibold text-[#0E4D3A]">{ticket.ticket_number}</span>
                              {ticket.sla_breach && <SlaBreachDot />}
                            </div>
                          </td>

                          {/* Subject */}
                          <td className="max-w-[280px] px-3">
                            <button
                              type="button"
                              className="block max-w-full truncate rounded font-semibold text-[#1A1C21] underline decoration-transparent decoration-2 underline-offset-2 transition-colors hover:text-[#0E4D3A] hover:decoration-[#0E4D3A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
                            >
                              {ticket.subject}
                            </button>
                            {ticket.category && (
                              <span className="mt-0.5 block text-[11px] text-[#8A8F9C]">{ticket.category}</span>
                            )}
                          </td>

                          {/* Contact */}
                          <td className="px-3 text-[#3A3E4A]">
                            {ticket.contact_name ?? <span className="text-[#8A8F9C]">—</span>}
                          </td>

                          {/* Priority */}
                          <td className="px-3">
                            <TicketPriorityPill priority={ticket.priority} />
                          </td>

                          {/* Status */}
                          <td className="px-3">
                            <TicketStatusPill status={ticket.status} />
                          </td>

                          {/* Assigned (managers) */}
                          {canManage && (
                            <td className="px-3 text-[#3A3E4A]">
                              {ticket.assignee_name ?? <span className="text-[#8A8F9C]">Unassigned</span>}
                            </td>
                          )}

                          {/* Age */}
                          <td className="px-3">
                            <span className={`text-xs tabular-nums ${ticket.sla_breach ? "font-bold text-red-600" : "text-[#8A8F9C]"}`}>
                              {timeAgo(ticket.created_at)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagination */}
          {!list.isLoading && list.total > 0 && (
            <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEFF2] px-3 py-3 sm:px-4" aria-label="Tickets pagination">
              <p className="text-sm text-[#3A3E4A]">Page {list.page} of {list.totalPages} · {list.total.toLocaleString()} tickets</p>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => list.setPage(list.page - 1)}
                  disabled={list.page === 1}
                  className="inline-flex h-11 items-center rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-[13px] font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                >
                  Previous
                </button>
                <button
                  onClick={() => list.setPage(list.page + 1)}
                  disabled={list.page >= list.totalPages}
                  className="inline-flex h-11 items-center rounded-[8px] bg-[#0E4D3A] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </section>
      </div>

      {/* New ticket modal */}
      {isNewOpen && (
        <NewTicketModal
          employees={employees}
          onClose={() => setIsNewOpen(false)}
          onCreated={() => {
            setIsNewOpen(false);
            showToast("Ticket created.");
            void list.loadTickets();
          }}
        />
      )}

      {/* Ticket detail drawer */}
      <TicketDetailModal
        ticketId={openTicketId}
        employees={employees}
        onClose={() => setOpenTicketId(null)}
        onChanged={() => { void list.loadTickets(); }}
      />
    </div>
  );
}
