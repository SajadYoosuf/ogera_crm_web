"use client";

import { useEffect, useRef, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Input, Pager, SegmentedControl, SelectMenu, Skeleton, Table, TableWrap, Td, Th, THead, Tr, UiIcon } from "@/components/ui";
import { PAGE_SIZE, useTicketsList } from "./hooks/useTicketsList";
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

/** SelectMenu cannot carry "" as a value, so "all" is a token mapped back to "" for the API. */
const ALL = "__all__";

const STATUS_OPTIONS: { value: TicketStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

const PRIORITY_OPTIONS = [
  { value: ALL, label: "All priorities" },
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const PLUS_ICON = <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;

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

  const filtered = list.hasFilters || !!list.submittedSearch;
  const showEmpty = !list.isLoading && list.tickets.length === 0;

  return (
    <div className="flex min-h-full flex-col">
      {/* sr-only live region */}
      <div role="status" aria-live="polite" aria-atomic className="sr-only">{toast}</div>

      {toast && (
        <div role="alert" className="fixed bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-card bg-navy-900 px-4 py-3 text-sm text-white shadow-lg">
          <UiIcon name="check" className="size-4 shrink-0 text-brand-300" />
          <span className="min-w-0 flex-1">{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="ml-2 flex size-8 shrink-0 items-center justify-center rounded-control opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-white" aria-label="Dismiss">
            <UiIcon name="close" className="size-3.5" />
          </button>
        </div>
      )}

      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Support</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-navy-500">
            {list.isLoading && !list.total
              ? "Loading tickets…"
              : <><span className="font-medium text-navy-800">{list.total.toLocaleString()}</span> {filtered ? "matching tickets" : list.total === 1 ? "ticket" : "tickets"}</>}
          </p>
          <Button variant="primary" onClick={() => setIsNewOpen(true)} leadingIcon={PLUS_ICON}>New ticket</Button>
        </div>

        <Card padded={false} accent aria-label="Ticket inbox" className="flex min-w-0 flex-col">
          {/* Toolbar: search and filters on one row from lg; status below */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <form onSubmit={(e) => { e.preventDefault(); list.submitSearch(list.search); }} role="search" className="w-full sm:w-72">
                <Input
                  id="tickets-search" type="search" aria-label="Search tickets" autoComplete="off"
                  value={list.search}
                  onChange={(e) => list.setSearch(e.target.value)}
                  onBlur={() => list.submitSearch(list.search)}
                  placeholder="Ticket number or subject"
                  leading={<UiIcon name="search" className="size-4" />}
                />
              </form>
              <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
                <SelectMenu
                  aria-label="Priority"
                  value={list.filters.priority || ALL}
                  onValueChange={(v) => list.changeFilter("priority", (v === ALL ? "" : v) as TicketPriority | "")}
                  options={PRIORITY_OPTIONS}
                  wrapperClassName="sm:w-44"
                />
                {canManage && (
                  <SelectMenu
                    aria-label="Assigned to"
                    value={list.filters.assignee_id ? String(list.filters.assignee_id) : ALL}
                    onValueChange={(v) => list.changeFilter("assignee_id", v === ALL ? "" : Number(v))}
                    options={[{ value: ALL, label: "All agents" }, ...employees.map((emp) => ({ value: String(emp.id), label: emp.name }))]}
                    wrapperClassName="sm:w-48"
                  />
                )}
                {list.hasFilters && <Button variant="ghost" onClick={list.clearFilters} className="min-[420px]:col-span-2 sm:col-span-1">Clear filters</Button>}
              </div>
            </div>

            {/* Six states: the control scrolls sideways on narrow phones instead of squeezing the labels. */}
            <div className="-mx-3 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
              <SegmentedControl
                label="Ticket status"
                value={list.filters.status}
                onValueChange={(v) => list.changeFilter("status", v as TicketStatus | "")}
                options={STATUS_OPTIONS}
                className="w-max min-w-full sm:min-w-0"
              />
            </div>
          </div>

          <div className="min-w-0">
            {list.error ? (
              <div className="p-4"><ErrorState title="Unable to load tickets" description={list.error} onRetry={() => void list.loadTickets()} /></div>
            ) : showEmpty ? (
              <EmptyState
                icon="inbox"
                title={filtered ? "No matches found" : "No tickets yet"}
                description={filtered ? "Try a different search or clear your filters." : "Open a ticket to log a customer issue and track it to resolution."}
                action={filtered
                  ? <Button onClick={list.clearFilters}>Clear filters</Button>
                  : <Button variant="primary" onClick={() => setIsNewOpen(true)} leadingIcon={PLUS_ICON}>Open first ticket</Button>}
              />
            ) : (
              <>
                {/* Phones: one card per ticket, the whole card opens it */}
                <ul className="divide-y divide-navy-100 xl:hidden" aria-label="Tickets" aria-busy={list.isLoading}>
                  {list.isLoading && list.tickets.length === 0
                    ? Array.from({ length: 4 }).map((_, i) => (
                      <li key={i} className="space-y-2.5 px-4 py-4"><Skeleton className="h-3.5 w-24" /><Skeleton className="h-4 w-48" /><Skeleton className="h-5 w-32" /></li>
                    ))
                    : list.tickets.map((ticket) => (
                      <li key={ticket.id}>
                        <button type="button" onClick={() => setOpenTicketId(ticket.id)} className="block w-full px-4 py-3.5 text-left transition-colors active:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35">
                          <span className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-1.5 font-mono text-xs font-medium text-brand-700">{ticket.ticket_number}{ticket.sla_breach && <SlaBreachDot />}</span>
                            <span className={`text-xs tabular-nums ${ticket.sla_breach ? "font-medium text-danger-600" : "text-navy-500"}`}>{timeAgo(ticket.created_at)}</span>
                          </span>
                          <span className="mt-1 block truncate text-[15px] font-medium text-navy-900">{ticket.subject}</span>
                          <span className="mt-0.5 block truncate text-[13px] text-navy-500">
                            {[ticket.category, ticket.contact_name, canManage ? (ticket.assignee_name ?? "Unassigned") : null].filter(Boolean).join(" · ") || "No contact"}
                          </span>
                          <span className="mt-2 flex flex-wrap gap-1.5"><TicketStatusPill status={ticket.status} /><TicketPriorityPill priority={ticket.priority} /></span>
                        </button>
                      </li>
                    ))}
                </ul>

                {/* Tablet and up: the table */}
                <TableWrap className="hidden xl:block">
                  <Table className="w-max min-w-full [&_td]:whitespace-nowrap" aria-busy={list.isLoading}>
                    <THead>
                      <tr>{tableColumns.map((col) => <Th key={col}>{col}</Th>)}</tr>
                    </THead>
                    <tbody>
                      {list.isLoading && list.tickets.length === 0 ? (
                        Array.from({ length: 8 }).map((_, i) => (
                          <Tr key={i}>{tableColumns.map((col) => <Td key={col}><Skeleton className="h-3.5 w-20" /></Td>)}</Tr>
                        ))
                      ) : (
                        list.tickets.map((ticket) => (
                          <Tr key={ticket.id} interactive onClick={() => setOpenTicketId(ticket.id)}>
                            <Td>
                              <span className="flex items-center gap-1.5 font-mono text-xs font-medium text-brand-700">
                                {ticket.ticket_number}
                                {ticket.sla_breach && <SlaBreachDot />}
                              </span>
                            </Td>
                            <Td className="max-w-[300px]">
                              {/* A real button, so the ticket opens from the keyboard; the row click is the mouse shortcut. */}
                              <button type="button" className="block max-w-full truncate rounded font-medium text-navy-900 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
                                {ticket.subject}
                              </button>
                              {ticket.category && <span className="mt-0.5 block text-xs text-navy-500">{ticket.category}</span>}
                            </Td>
                            <Td>{ticket.contact_name ?? <span className="text-navy-400">—</span>}</Td>
                            <Td><TicketPriorityPill priority={ticket.priority} /></Td>
                            <Td><TicketStatusPill status={ticket.status} /></Td>
                            {canManage && <Td>{ticket.assignee_name ?? <span className="text-navy-400">Unassigned</span>}</Td>}
                            <Td>
                              <span className={`text-[13px] tabular-nums ${ticket.sla_breach ? "font-medium text-danger-600" : "text-navy-500"}`}>{timeAgo(ticket.created_at)}</span>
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
            <Pager page={list.page} pageSize={PAGE_SIZE} total={list.total} noun="tickets" onPage={list.setPage} label="Tickets pagination" />
          )}
        </Card>
      </div>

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

      <TicketDetailModal
        ticketId={openTicketId}
        employees={employees}
        onClose={() => setOpenTicketId(null)}
        onChanged={() => { void list.loadTickets(); }}
      />
    </div>
  );
}
