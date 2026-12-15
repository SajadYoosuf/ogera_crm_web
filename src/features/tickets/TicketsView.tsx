"use client";

/**
 * /dashboard/tickets — the support queue. Each row says what is wrong, who it is for, who has it and how old
 * it is; the coloured edge is the priority. A ticket nobody has can be taken from the row.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus } from "lucide-react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState, ErrorState, Pager, SegmentedControl, SelectMenu, Skeleton, buttonClass, cn, initialsOf, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { assignTicket, type TicketListItem, type TicketPriority, type TicketStatus } from "./api/tickets";
import { TicketPriorityPill, TicketStatusPill } from "./components/TicketStatusPill";
import { TicketSummaryStrip } from "./components/TicketSummaryStrip";
import { PAGE_SIZE, useTicketsList } from "./hooks/useTicketsList";
import { PRIORITIES, PRIORITY_EDGE, STATUSES, timeAgo, useAgents } from "./shared";

/** SelectMenu cannot carry "" as a value, so "all" is a token mapped back to "" for the API. */
const ALL = "__all__";

export default function TicketsView() {
  const { token } = useAuth();
  const router = useRouter();
  const list = useTicketsList();
  const { agents, canAssign, me } = useAgents();
  const [statsKey, setStatsKey] = useState(0);
  const [taking, setTaking] = useState<number | null>(null);
  const mine = !!me && list.filters.assignee_id === me.id;
  const showEmpty = !list.isLoading && list.tickets.length === 0;

  async function take(ticket: TicketListItem) {
    if (!token || !me) return;
    setTaking(ticket.id);
    try {
      await assignTicket(token, ticket.id, { assignee_id: me.id });
      toast.success(`${ticket.ticket_number} is yours.`);
      setStatsKey((k) => k + 1);
      await list.loadTickets();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not take the ticket.");
    } finally {
      setTaking(null);
    }
  }

  const newTicket = (label: string, compact = false) => (
    <Link href="/dashboard/tickets/new" aria-label={label} className={buttonClass("primary", "md", compact ? "max-sm:ml-auto max-sm:size-11 max-sm:px-0!" : undefined)}><Plus className="size-4" aria-hidden="true" /><span className={compact ? "max-sm:sr-only" : undefined}>{label}</span></Link>
  );

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Support</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-navy-500 max-sm:hidden">Customer problems being tracked until they are fixed.</p>
          {newTicket("New ticket", true)}
        </div>

        <TicketSummaryStrip reloadKey={statsKey} status={list.filters.status} onStatusChange={(v) => list.changeFilter("status", v)} />

        <Card padded={false} accent aria-label="Ticket queue" className="flex min-w-0 flex-col">
          {/* Status on the left, the other filters on the right: one row on wide screens. */}
          <div className="flex flex-col gap-3 border-b border-navy-100 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="max-w-full">
              <SegmentedControl label="Ticket status" value={list.filters.status}
                onValueChange={(v) => list.changeFilter("status", v as TicketStatus | "")}
                options={[{ value: "", label: "All" }, ...STATUSES]} className="max-sm:!grid max-sm:grid-cols-3" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <SelectMenu aria-label="Priority" value={list.filters.priority || ALL}
                onValueChange={(v) => list.changeFilter("priority", (v === ALL ? "" : v) as TicketPriority | "")}
                options={[{ value: ALL, label: "All priorities" }, ...PRIORITIES.map((p) => ({ value: p.value, label: p.label }))]} wrapperClassName="sm:w-44" />
              {canAssign ? (
                <SelectMenu aria-label="Assigned to" value={list.filters.assignee_id ? String(list.filters.assignee_id) : ALL}
                  onValueChange={(v) => list.changeFilter("assignee_id", v === ALL ? "" : Number(v))}
                  options={[{ value: ALL, label: "All agents" }, ...agents.map((a) => ({ value: String(a.id), label: a.name }))]} wrapperClassName="sm:w-48" />
              ) : (
                <Button variant={mine ? "primary" : "secondary"} aria-pressed={mine} onClick={() => { if (me) list.changeFilter("assignee_id", mine ? "" : me.id); }}>Only mine</Button>
              )}
              {list.hasFilters && <Button variant="ghost" onClick={list.clearFilters}>Clear filters</Button>}
            </div>
          </div>

          {list.error ? (
            <div className="p-4"><ErrorState title="Unable to load tickets" description={list.error} onRetry={() => void list.loadTickets()} /></div>
          ) : showEmpty ? (
            <EmptyState icon="inbox"
              title={list.hasFilters ? "No tickets match" : "No tickets yet"}
              description={list.hasFilters ? "Try another status, priority or person." : "Log a customer problem and follow it until it is fixed."}
              action={list.hasFilters ? <Button onClick={list.clearFilters}>Clear filters</Button> : newTicket("Log the first ticket")} />
          ) : list.isLoading && list.tickets.length === 0 ? (
            <div className="divide-y divide-navy-100" aria-busy="true" aria-label="Loading tickets">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="space-y-2 px-5 py-4"><Skeleton className="h-4 w-64 max-w-full" /><Skeleton className="h-3 w-40" /></div>)}
            </div>
          ) : (
            <ul aria-label="Tickets" aria-busy={list.isLoading} className="divide-y divide-navy-100">
              {list.tickets.map((ticket) => {
                const href = `/dashboard/tickets/${ticket.id}`;
                const free = ticket.assignee_id == null && ticket.status !== "closed" && ticket.status !== "resolved";
                return (
                  // The row is a mouse shortcut; the subject link is the real control for keyboard and screen reader.
                  <li key={ticket.id} onClick={() => router.push(href)} className="relative flex cursor-pointer flex-col gap-2 py-3.5 pl-5 pr-4 transition-colors hover:bg-brand-50/50 lg:flex-row lg:items-center lg:gap-4">
                    <span aria-hidden="true" className={cn("absolute inset-y-2 left-1.5 w-1 rounded-full", PRIORITY_EDGE[ticket.priority])} />
                    <div className="min-w-0 flex-1">
                      <Link href={href} onClick={(e) => e.stopPropagation()} className="block truncate rounded text-[15px] font-semibold text-navy-900 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">{ticket.subject}</Link>
                      <p className="mt-0.5 truncate text-[13px] text-navy-500">
                        {[ticket.ticket_number, ticket.contact_name ?? "No contact", ticket.category].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 lg:w-52">
                      <TicketStatusPill status={ticket.status} />
                      <TicketPriorityPill priority={ticket.priority} />
                    </div>
                    <div className="flex min-w-0 items-center gap-2 lg:w-48">
                      {free ? (
                        <>
                          <span className="text-[13px] text-navy-500">Nobody yet</span>
                          <Button size="sm" loading={taking === ticket.id} aria-label={`Take ${ticket.ticket_number}`} onClick={(e) => { e.stopPropagation(); void take(ticket); }}>Take it</Button>
                        </>
                      ) : ticket.assignee_name ? (
                        <>
                          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{initialsOf(ticket.assignee_name)}</span>
                          <span className="truncate text-[13px] text-navy-700">{ticket.assignee_name}</span>
                        </>
                      ) : <span className="text-[13px] text-navy-400">Unassigned</span>}
                    </div>
                    <div className="text-[13px] tabular-nums lg:w-28 lg:text-right">
                      <span className={ticket.sla_breach ? "font-semibold text-danger-600" : "text-navy-500"}>{timeAgo(ticket.created_at)}</span>
                      {ticket.sla_breach && <span className="ml-2 text-xs font-medium text-danger-600 lg:ml-0 lg:block">Past due</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {!list.error && !list.isLoading && list.total > 0 && (
            <Pager page={list.page} pageSize={PAGE_SIZE} total={list.total} noun="tickets" onPage={list.setPage} label="Tickets pagination" />
          )}
        </Card>
      </div>
    </div>
  );
}
