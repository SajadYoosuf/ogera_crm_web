"use client";

import { useEffect, useRef, useState } from "react";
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
  { value: "in_progress", label: "In Progress" },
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
    <div className={`flex gap-3 ${comment.is_internal ? "opacity-80" : ""}`}>
      {/* Avatar */}
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E7F5EE] text-[11px] font-bold uppercase text-[#0E4D3A]">
        {(comment.author_name ?? "?").slice(0, 2)}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-[#1A1C21]">{comment.author_name ?? "Unknown"}</span>
          {comment.is_internal && (
            <span className="rounded-full bg-amber-100 px-2 py-[1px] text-[10px] font-semibold uppercase tracking-wide text-amber-700">Internal</span>
          )}
          <span className="text-[11px] text-[#8A8F9C]" title={formatTs(comment.created_at)}>{timeAgo(comment.created_at)}</span>
        </div>
        <div className={`rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#3A3E4A] ${comment.is_internal ? "bg-amber-50 ring-1 ring-amber-200" : "bg-[#F4FBF7] ring-1 ring-[#D1EDDF]"}`}>
          {comment.body}
        </div>
      </div>
    </div>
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

  const backdropRef = useRef<HTMLDivElement>(null);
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

  if (!ticketId) return null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-detail-title"
        className="flex max-h-[88vh] w-full max-w-[640px] flex-col rounded-2xl bg-white shadow-2xl"
        style={{ animation: "ticketModalIn 0.18s ease-out" }}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#EFEFF2] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {ticket && (
              <>
                <span className="text-xs font-semibold tracking-wide text-[#8A8F9C]">{ticket.ticket_number}</span>
                {ticket.sla_breach && <SlaBreachDot />}
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7080] hover:bg-[#F3F4F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
            aria-label="Close"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex flex-1 items-center justify-center">
            <svg className="h-8 w-8 animate-spin text-[#0E4D3A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-label="Loading"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /></svg>
          </div>
        )}

        {/* Error */}
        {fetchError && !loading && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="text-[15px] font-semibold text-[#1A1C21]">Could not load ticket</span>
            <p className="text-sm text-[#6B7080]">{fetchError}</p>
          </div>
        )}

        {/* Content */}
        {ticket && !loading && (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto">
              {/* Subject + meta */}
              <div className="border-b border-[#EFEFF2] px-5 py-4">
                <h2 id="ticket-detail-title" className="text-[17px] font-bold leading-snug text-[#1A1C21]">{ticket.subject}</h2>
                {ticket.description && (
                  <p className="mt-2 text-[13.5px] leading-relaxed text-[#4B5060]">{ticket.description}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <TicketStatusPill status={ticket.status} />
                  <TicketPriorityPill priority={ticket.priority} />
                  {ticket.category && (
                    <span className="rounded-[6px] bg-[#F3F4F6] px-2.5 py-[3px] text-xs font-semibold text-[#4B5060]">{ticket.category}</span>
                  )}
                </div>
              </div>

              {/* Detail grid */}
              <div className="border-b border-[#EFEFF2] px-5 py-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  {/* Contact */}
                  <div>
                    <dt className="text-xs font-semibold text-[#8A8F9C]">Contact</dt>
                    <dd className="mt-0.5 font-medium text-[#1A1C21]">{ticket.contact_name ?? <span className="text-[#8A8F9C]">None</span>}</dd>
                  </div>
                  {/* Created */}
                  <div>
                    <dt className="text-xs font-semibold text-[#8A8F9C]">Created</dt>
                    <dd className="mt-0.5 text-[#3A3E4A]">{formatDate(ticket.created_at)}</dd>
                  </div>
                  {/* Created by */}
                  <div>
                    <dt className="text-xs font-semibold text-[#8A8F9C]">Raised by</dt>
                    <dd className="mt-0.5 font-medium text-[#1A1C21]">{ticket.created_by_name ?? <span className="text-[#8A8F9C]">—</span>}</dd>
                  </div>
                  {/* Resolved at */}
                  {ticket.resolved_at && (
                    <div>
                      <dt className="text-xs font-semibold text-[#8A8F9C]">Resolved</dt>
                      <dd className="mt-0.5 text-[#3A3E4A]">{formatDate(ticket.resolved_at)}</dd>
                    </div>
                  )}
                </dl>

                {/* Inline controls: status, priority, assignee */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#8A8F9C]">Status</span>
                    <select
                      value={ticket.status}
                      onChange={(e) => void handleStatusChange(e.target.value as TicketStatus)}
                      disabled={updatingStatus || ticket.status === "closed"}
                      className="crm-input py-1.5 text-xs disabled:opacity-60"
                      aria-label="Change status"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-[#8A8F9C]">Priority</span>
                    <select
                      value={ticket.priority}
                      onChange={(e) => void handlePriorityChange(e.target.value as TicketPriority)}
                      disabled={updatingPriority || ticket.status === "closed"}
                      className="crm-input py-1.5 text-xs disabled:opacity-60"
                      aria-label="Change priority"
                    >
                      {PRIORITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  {canManage && (
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-semibold text-[#8A8F9C]">Assigned to</span>
                      <select
                        value={ticket.assignee_id != null ? String(ticket.assignee_id) : ""}
                        onChange={(e) => void handleAssigneeChange(e.target.value)}
                        disabled={updatingAssignee || ticket.status === "closed"}
                        className="crm-input py-1.5 text-xs disabled:opacity-60"
                        aria-label="Change assignee"
                      >
                        <option value="">Unassigned</option>
                        {employees.map((emp) => (
                          <option key={emp.id} value={String(emp.id)}>{emp.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                {inlineError && <p role="alert" className="mt-2 text-xs text-red-600">{inlineError}</p>}
              </div>

              {/* Comment thread */}
              <div className="px-5 py-4">
                <h3 className="mb-4 text-[13px] font-bold uppercase tracking-wider text-[#8A8F9C]">
                  Thread {ticket.comments.length > 0 && `· ${ticket.comments.length}`}
                </h3>
                {ticket.comments.length === 0 ? (
                  <p className="text-[13px] text-[#8A8F9C]">No comments yet. Add the first note below.</p>
                ) : (
                  <div className="flex flex-col gap-5">
                    {ticket.comments.map((c) => (
                      <CommentBubble key={c.id} comment={c} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Add comment — only when ticket is not closed */}
            {ticket.status !== "closed" && (
              <div className="shrink-0 border-t border-[#EFEFF2] px-5 py-4">
                <form onSubmit={(e) => void handleAddComment(e)} className="flex flex-col gap-3">
                  <textarea
                    ref={textareaRef}
                    rows={2}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") void handleAddComment(e as unknown as React.FormEvent); }}
                    placeholder="Add a note or reply… (Ctrl+Enter to submit)"
                    className="crm-input min-h-[72px] resize-none py-2.5 text-sm"
                    aria-label="Comment body"
                  />
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex cursor-pointer select-none items-center gap-2 text-[13px] text-[#4B5060]">
                      <input
                        type="checkbox"
                        checked={isInternal}
                        onChange={(e) => setIsInternal(e.target.checked)}
                        className="h-4 w-4 rounded border-[#DEE1E5] accent-[#0E4D3A]"
                      />
                      Internal note (not visible to customer)
                    </label>
                    <button
                      type="submit"
                      disabled={submittingComment || !commentBody.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0E4D3A] px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0B3E2F] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
                    >
                      {submittingComment ? (
                        <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" /></svg>
                      ) : (
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
                      )}
                      Post
                    </button>
                  </div>
                  {commentError && <p role="alert" className="text-xs text-red-600">{commentError}</p>}
                </form>
              </div>
            )}
          </div>
        )}
      </section>

      <style>{`
        @keyframes ticketModalIn {
          from { opacity: 0; transform: scale(0.97); }
          to   { opacity: 1; transform: scale(1); }
        }
        @media (prefers-reduced-motion: reduce) {
          section[role=dialog] { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
