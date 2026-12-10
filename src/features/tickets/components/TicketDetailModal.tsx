"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, ErrorState, Modal, Select, Spinner, StatusPill, Textarea } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import type { Employee } from "@/lib/api/auth";
import {
  getTicket,
  updateTicket,
  assignTicket,
  addTicketComment,
  type TicketDetail,
  type TicketComment,
  type TicketStatus,
  type TicketPriority,
} from "../api/tickets";
import { TicketStatusPill, TicketPriorityPill, SlaBreachDot } from "./TicketStatusPill";

interface Props {
  ticketId: number | null;
  employees: Employee[];
  onClose: () => void;
  onChanged: () => void;
}

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

const PRIORITY_OPTIONS: { value: TicketPriority; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

function formatTs(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function CommentBubble({ comment }: { comment: TicketComment }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold uppercase text-brand-700 ring-1 ring-brand-100">
        {(comment.author_name ?? "?").slice(0, 2)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-navy-900">{comment.author_name ?? "Unknown"}</span>
          {comment.is_internal && <StatusPill tone="warning" dot={false} size="sm">Internal</StatusPill>}
          <time dateTime={comment.created_at} className="text-xs text-navy-500" title={formatTs(comment.created_at)}>{timeAgo(comment.created_at)}</time>
        </div>
        <p className={`whitespace-pre-wrap break-words rounded-control px-3.5 py-2.5 text-sm leading-relaxed text-navy-700 ring-1 ring-inset ${comment.is_internal ? "bg-warning-50 ring-warning-200" : "bg-navy-50 ring-navy-100"}`}>
          {comment.body}
        </p>
      </div>
    </li>
  );
}

export default function TicketDetailModal({ ticketId, employees, onClose, onChanged }: Props) {
  const { token, user } = useAuth();
  const canManage = isLeadHead(user);

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const [commentBody, setCommentBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState("");

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updatingPriority, setUpdatingPriority] = useState(false);
  const [updatingAssignee, setUpdatingAssignee] = useState(false);
  const [inlineError, setInlineError] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!ticketId || !token) return;
    setLoading(true);
    setFetchError("");
    setTicket(null);
    getTicket(token, ticketId)
      .then(setTicket)
      .catch((err) => setFetchError(err instanceof Error ? err.message : "Could not load ticket."))
      .finally(() => setLoading(false));
  }, [ticketId, token]);

  async function handleStatusChange(value: TicketStatus) {
    if (!token || !ticket) return;
    setUpdatingStatus(true);
    try {
      const updated = await updateTicket(token, ticket.id, { status: value });
      setTicket((prev) => prev ? { ...prev, ...updated } : prev);
      onChanged();
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handlePriorityChange(value: TicketPriority) {
    if (!token || !ticket) return;
    setUpdatingPriority(true);
    try {
      const updated = await updateTicket(token, ticket.id, { priority: value });
      setTicket((prev) => prev ? { ...prev, ...updated } : prev);
      onChanged();
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : "Priority update failed.");
    } finally {
      setUpdatingPriority(false);
    }
  }

  async function handleAssigneeChange(value: string) {
    if (!token || !ticket) return;
    setUpdatingAssignee(true);
    try {
      const updated = await assignTicket(token, ticket.id, { assignee_id: value ? Number(value) : null });
      setTicket((prev) => prev ? { ...prev, ...updated } : prev);
      onChanged();
    } catch (err) {
      setInlineError(err instanceof Error ? err.message : "Assign failed.");
    } finally {
      setUpdatingAssignee(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !ticket || !commentBody.trim()) return;
    setSubmittingComment(true);
    setCommentError("");
    try {
      const comment = await addTicketComment(token, ticket.id, {
        body: commentBody.trim(),
        is_internal: isInternal,
      });
      setTicket((prev) => prev ? { ...prev, comments: [...prev.comments, comment] } : prev);
      setCommentBody("");
      setIsInternal(false);
      onChanged();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : "Could not add comment.");
    } finally {
      setSubmittingComment(false);
    }
  }

  const closed = ticket?.status === "closed";

  return (
    <Modal
      open={ticketId != null}
      onClose={onClose}
      size="lg"
      title={ticket ? ticket.subject : loading ? "Loading ticket…" : "Ticket"}
      description={ticket ? (
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs">{ticket.ticket_number}</span>
          {ticket.sla_breach && <span className="flex items-center gap-1.5 text-xs font-medium text-danger-600"><SlaBreachDot />SLA breached</span>}
        </span>
      ) : undefined}
      footer={ticket && !loading && !closed ? (
        <form onSubmit={(e) => void handleAddComment(e)} className="flex w-full flex-col gap-3">
          <Textarea
            ref={textareaRef}
            aria-label="Reply or note"
            rows={2}
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void handleAddComment(e as unknown as React.FormEvent); }}
            placeholder="Add a note or reply (Ctrl+Enter to post)"
            className="min-h-[72px] resize-none"
            error={commentError || undefined}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Checkbox label="Internal note" description="Not visible to the customer" checked={isInternal} onCheckedChange={setIsInternal} />
            <Button variant="primary" type="submit" loading={submittingComment} disabled={!commentBody.trim()} className="ml-auto">Post</Button>
          </div>
        </form>
      ) : undefined}
    >
      {loading && (
        <div className="flex items-center justify-center py-16 text-brand-700"><Spinner className="size-7" /><span className="sr-only">Loading ticket</span></div>
      )}

      {fetchError && !loading && (
        <ErrorState title="Could not load ticket" description={fetchError} />
      )}

      {ticket && !loading && (
        <div className="flex flex-col gap-5">
          {ticket.description && <p className="whitespace-pre-wrap text-sm leading-relaxed text-navy-600">{ticket.description}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <TicketStatusPill status={ticket.status} />
            <TicketPriorityPill priority={ticket.priority} />
            {ticket.category && <StatusPill dot={false}>{ticket.category}</StatusPill>}
          </div>

          <dl className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-control border border-navy-100 bg-navy-50/50 p-3.5 text-sm min-[400px]:grid-cols-2">
            <div>
              <dt className="text-xs text-navy-500">Contact</dt>
              <dd className="mt-0.5 font-medium text-navy-900">{ticket.contact_name ?? <span className="font-normal text-navy-400">None</span>}</dd>
            </div>
            <div>
              <dt className="text-xs text-navy-500">Created</dt>
              <dd className="mt-0.5 text-navy-700">{formatDate(ticket.created_at)}</dd>
            </div>
            <div>
              <dt className="text-xs text-navy-500">Raised by</dt>
              <dd className="mt-0.5 font-medium text-navy-900">{ticket.created_by_name ?? <span className="font-normal text-navy-400">—</span>}</dd>
            </div>
            {ticket.resolved_at && (
              <div>
                <dt className="text-xs text-navy-500">Resolved</dt>
                <dd className="mt-0.5 text-navy-700">{formatDate(ticket.resolved_at)}</dd>
              </div>
            )}
          </dl>

          <div className={`grid grid-cols-1 gap-3 ${canManage ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            <Select label="Status" value={ticket.status} disabled={updatingStatus || closed} onChange={(e) => void handleStatusChange(e.target.value as TicketStatus)}>
              {STATUS_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </Select>
            <Select label="Priority" value={ticket.priority} disabled={updatingPriority || closed} onChange={(e) => void handlePriorityChange(e.target.value as TicketPriority)}>
              {PRIORITY_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </Select>
            {canManage && (
              <Select label="Assigned to" value={ticket.assignee_id != null ? String(ticket.assignee_id) : ""} disabled={updatingAssignee || closed} onChange={(e) => void handleAssigneeChange(e.target.value)}>
                <option value="">Unassigned</option>
                {/* The assignee may be missing from the active-staff list (inactive, or not loaded yet). Show them
                    anyway, or the native select would silently fall back to "Unassigned". */}
                {ticket.assignee_id != null && !employees.some((emp) => emp.id === ticket.assignee_id) && (
                  <option value={String(ticket.assignee_id)}>{ticket.assignee_name ?? `Employee #${ticket.assignee_id}`}</option>
                )}
                {employees.map((emp) => <option key={emp.id} value={String(emp.id)}>{emp.name}</option>)}
              </Select>
            )}
          </div>
          {closed && <p className="-mt-2 text-xs text-navy-500">This ticket is closed, so it can no longer be changed or replied to.</p>}
          {inlineError && <p role="alert" className="-mt-2 text-sm text-danger-600">{inlineError}</p>}

          <section aria-label="Conversation">
            <h3 className="mb-3 text-sm font-semibold text-navy-900">
              Conversation{ticket.comments.length > 0 && <span className="ml-1.5 font-normal text-navy-500">{ticket.comments.length}</span>}
            </h3>
            {ticket.comments.length === 0 ? (
              <p className="text-sm text-navy-500">No replies yet.{closed ? "" : " Add the first note below."}</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {ticket.comments.map((c) => <CommentBubble key={c.id} comment={c} />)}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
