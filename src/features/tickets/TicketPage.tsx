"use client";

/**
 * /dashboard/tickets/[id] — one problem. The conversation is the page; who has it, how urgent it is and how
 * to reach the customer sit beside it. The header offers the one next step for the ticket's state.
 */

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Phone } from "lucide-react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, ErrorState, Modal, SegmentedControl, Select, Skeleton, Textarea, buttonClass, cn, initialsOf, toast } from "@/components/ui";
import { ON_DARK_BUTTON, RECORD_BAND, RecordFacts, RecordPanel, RecordTrack, type TrackStep } from "@/components/ui/Record";
import { useAuth } from "@/context/AuthContext";
import { addTicketComment, assignTicket, getTicket, updateTicket, type Ticket, type TicketDetail, type TicketPriority, type TicketStatus } from "./api/tickets";
import { PRIORITIES, STATUSES, formatWhen, timeAgo, useAgents } from "./shared";

const reason = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

function Message({ author, when, internal = false, opening = false, children }: { author: string; when: string; internal?: boolean; opening?: boolean; children: string }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", internal ? "bg-warning-50 text-warning-600 ring-1 ring-warning-200" : "bg-brand-50 text-brand-700 ring-1 ring-brand-100")}>{initialsOf(author)}</span>
      <div className={cn("min-w-0 flex-1 rounded-card border px-4 py-3", internal ? "border-warning-200 bg-warning-50" : "border-navy-200/70 bg-white shadow-card")}>
        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
          <span className="font-semibold text-navy-900">{author}</span>
          <span className="text-navy-500">{opening ? "reported this" : internal ? "left an internal note" : "added an update"}</span>
          <time dateTime={when} title={formatWhen(when)} className="ml-auto text-xs text-navy-500">{timeAgo(when)}</time>
        </p>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-navy-700">{children}</p>
      </div>
    </li>
  );
}

export default function TicketPage({ id }: { id: number }) {
  const { token } = useAuth();
  const { agents, canAssign, me } = useAgents();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const [kind, setKind] = useState<"update" | "note">("update");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getTicket(token, id)
      .then((t) => { if (!cancelled) { setTicket(t); setLoadError(""); } })
      .catch((err) => { if (!cancelled) setLoadError(reason(err, "Could not load the ticket.")); });
    return () => { cancelled = true; };
  }, [token, id, reloadKey]);

  /** Every change goes through here, so controls lock while one is saving and failures show in one place. */
  async function change(save: () => Promise<Ticket>, done: string) {
    setBusy(true);
    setError("");
    try {
      const updated = await save();
      // A change reply may leave out the phone, and never has the comments, so keep what is already here.
      setTicket((prev) => (prev ? { ...prev, ...updated, contact_phone: updated.contact_phone ?? prev.contact_phone, comments: prev.comments } : prev));
      toast.success(done);
    } catch (err) {
      setError(reason(err, "Could not save the change."));
    } finally {
      setBusy(false);
    }
  }

  const save = (status: TicketStatus) => {
    if (token && ticket) void change(() => updateTicket(token, ticket.id, { status }), `Marked ${STATUSES.find((s) => s.value === status)?.label.toLowerCase()}.`);
  };
  // Closing cannot be undone (the server locks the ticket), so it is confirmed first.
  const setStatus = (status: TicketStatus) => { if (status === "closed") setClosing(true); else save(status); };

  const assign = (assignee: number | null, done: string) => {
    if (token && ticket) void change(() => assignTicket(token, ticket.id, { assignee_id: assignee }), done);
  };

  async function post(e?: FormEvent) {
    e?.preventDefault();
    if (!token || !ticket || !body.trim() || posting) return;
    setPosting(true);
    setPostError("");
    try {
      const comment = await addTicketComment(token, ticket.id, { body: body.trim(), is_internal: kind === "note" });
      setTicket((prev) => (prev ? { ...prev, comments: [...prev.comments, comment] } : prev));
      setBody("");
    } catch (err) {
      setPostError(reason(err, "Could not post it."));
    } finally {
      setPosting(false);
    }
  }

  const closed = ticket?.status === "closed";
  const at = STATUSES.findIndex((s) => s.value === ticket?.status);
  const steps: TrackStep[] = STATUSES.map((s, i) => ({
    key: s.value,
    label: s.label,
    // Waiting on the customer is a detour, so it is not ticked as passed.
    state: i === at ? "current" : i < at && s.value !== "pending" ? "done" : "todo",
    onSelect: closed ? undefined : () => setStatus(s.value),
  }));

  const onDark = (label: string, run: () => void) => <Button variant="secondary" className={cn(ON_DARK_BUTTON, "disabled:!bg-white/10")} disabled={busy} onClick={run}>{label}</Button>;
  const primary = (label: string, run: () => void) => <Button variant="primary" loading={busy} onClick={run}>{label}</Button>;

  function nextStep(t: TicketDetail) {
    if (t.status === "closed") return null;
    if (t.status === "resolved") return <>{primary("Close ticket", () => setStatus("closed"))}{onDark("Reopen", () => setStatus("in_progress"))}</>;
    if (t.assignee_id == null && me) return <>{primary("Take this ticket", () => assign(me.id, "The ticket is yours."))}{onDark("Mark resolved", () => setStatus("resolved"))}</>;
    if (t.status === "pending") return <>{primary("Resume work", () => setStatus("in_progress"))}{onDark("Mark resolved", () => setStatus("resolved"))}</>;
    if (t.status === "open") return <>{primary("Start work", () => setStatus("in_progress"))}{onDark("Mark resolved", () => setStatus("resolved"))}</>;
    return <>{primary("Mark resolved", () => setStatus("resolved"))}{onDark("Waiting on customer", () => setStatus("pending"))}</>;
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Ticket</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href="/dashboard/tickets" label="Back to support" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {loadError ? (
          <ErrorState title="Could not load the ticket" description={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : !ticket ? (
          <div className="space-y-4" role="status" aria-label="Loading ticket"><Skeleton className="h-44 w-full" /><Skeleton className="h-64 w-full" /></div>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            <section aria-label="Ticket summary" className={cn("relative isolate overflow-clip rounded-card p-4 text-white shadow-lg sm:p-6", RECORD_BAND)}>
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-white/60">{[ticket.ticket_number, ticket.category].filter(Boolean).join(", ")}</p>
                  <h2 className="mt-1 break-words text-2xl font-semibold tracking-[-0.015em] sm:text-[28px]">{ticket.subject}</h2>
                  <p className="mt-1 text-sm text-white/70">
                    {PRIORITIES.find((p) => p.value === ticket.priority)?.label} priority, opened {timeAgo(ticket.created_at)}
                    {ticket.sla_breach && <span className="ml-2 rounded-full bg-danger-600 px-2.5 py-0.5 text-xs font-medium text-white">Past due</span>}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">{nextStep(ticket)}</div>
              </div>
              <div className="mt-5"><RecordTrack label="Ticket progress" steps={steps} disabled={busy} /></div>
            </section>

            {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">{error}</p>}

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <section aria-label="Conversation" className="min-w-0 space-y-4">
                <ul className="space-y-3">
                  <Message opening author={ticket.created_by_name ?? "Someone"} when={ticket.created_at}>{ticket.description || "No description was given."}</Message>
                  {ticket.comments.map((c) => <Message key={c.id} author={c.author_name ?? "Unknown"} when={c.created_at} internal={c.is_internal}>{c.body}</Message>)}
                </ul>

                {closed ? (
                  <p className="rounded-card border border-navy-200/70 bg-navy-50 px-4 py-3 text-sm text-navy-600">This ticket is closed, so it can no longer be changed or replied to.</p>
                ) : (
                  <form onSubmit={(e) => void post(e)} aria-label="Add to the conversation" className={cn("space-y-3 rounded-card border p-4 shadow-card", kind === "note" ? "border-warning-200 bg-warning-50" : "border-navy-200/70 bg-white")}>
                    <SegmentedControl label="Kind" value={kind} onValueChange={(v) => { if (v) setKind(v as "update" | "note"); }}
                      options={[{ value: "update", label: "Update" }, { value: "note", label: "Internal note" }]} />
                    <Textarea aria-label="Message" rows={3} value={body} onChange={(e) => setBody(e.target.value)}
                      onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void post(); }}
                      placeholder={kind === "note" ? "Something only your team should read" : "What happened, or what was done"} />
                    {postError && <p role="alert" className="text-sm text-danger-600">{postError}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-navy-500">Saved on the ticket. Nothing is sent to the customer.</p>
                      <Button type="submit" variant="primary" loading={posting} disabled={!body.trim()} className="ml-auto">{kind === "note" ? "Add note" : "Post update"}</Button>
                    </div>
                  </form>
                )}
              </section>

              <aside className="min-w-0 space-y-4">
                <RecordPanel title="Handling">
                  <div className="space-y-3">
                    {canAssign ? (
                      <Select label="Assigned to" value={ticket.assignee_id != null ? String(ticket.assignee_id) : ""} disabled={busy || closed}
                        onChange={(e) => assign(e.target.value ? Number(e.target.value) : null, "Assignment saved.")}>
                        <option value="">Unassigned</option>
                        {/* The assignee may not be in the active list; show them anyway or the select would read "Unassigned". */}
                        {ticket.assignee_id != null && !agents.some((a) => a.id === ticket.assignee_id) && <option value={String(ticket.assignee_id)}>{ticket.assignee_name ?? `Employee #${ticket.assignee_id}`}</option>}
                        {agents.map((a) => <option key={a.id} value={String(a.id)}>{a.name}</option>)}
                      </Select>
                    ) : (
                      <p className="text-sm text-navy-700"><span className="text-navy-500">Assigned to </span>{ticket.assignee_name ?? "nobody yet"}</p>
                    )}
                    <Select label="Priority" value={ticket.priority} disabled={busy || closed}
                      onChange={(e) => { if (token) void change(() => updateTicket(token, ticket.id, { priority: e.target.value as TicketPriority }), "Priority saved."); }}>
                      {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </Select>
                  </div>
                </RecordPanel>

                <RecordPanel title="Customer">
                  {ticket.contact_id ? (
                    <>
                      <Link href={`/dashboard/contacts/${ticket.contact_id}`} className="text-sm font-semibold text-navy-900 hover:text-brand-700">{ticket.contact_name ?? "Open contact"}</Link>
                      {ticket.contact_phone && <a href={`tel:${ticket.contact_phone}`} className={buttonClass("secondary", "md", "mt-3 w-full")}><Phone className="size-4" aria-hidden="true" /> Call {ticket.contact_phone}</a>}
                    </>
                  ) : <p className="text-sm text-navy-500">No contact linked.</p>}
                </RecordPanel>

                <RecordPanel title="Dates">
                  <RecordFacts items={[
                    { label: "Opened", value: formatWhen(ticket.created_at) },
                    { label: "Resolved", value: ticket.resolved_at && (ticket.status === "resolved" || closed) ? formatWhen(ticket.resolved_at) : null },
                    { label: "Last change", value: formatWhen(ticket.updated_at) },
                  ]} />
                </RecordPanel>
              </aside>
            </div>
          </div>
        )}
      </main>

      <Modal open={closing} onClose={() => setClosing(false)} size="sm" placement="center" title="Close this ticket?"
        description="A closed ticket can't be reopened, changed or replied to."
        footer={
          <>
            <Button onClick={() => setClosing(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => { setClosing(false); save("closed"); }}>Close ticket</Button>
          </>
        }>
        <p className="text-sm font-medium text-navy-900">{ticket?.subject}</p>
      </Modal>
    </div>
  );
}
