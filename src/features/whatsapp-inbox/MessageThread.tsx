"use client";

/**
 * MessageThread — the centre panel: chat bubbles for one conversation plus the reply composer.
 *
 * Mount it with key={conversationId} so switching conversation resets all state.
 * Reloads when the parent's `liveTick` changes (the server said this chat changed) and, as a safety net,
 * every 60 s while the tab is visible. New inbound messages are marked read
 * as soon as they are shown, then onRead() lets the parent refresh badges.
 * Meta only allows free text within 24 hours of the customer's last message;
 * outside that window a pre-approved template must be used.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listLeadStatuses, updateLead, type LeadStatus, type LeadStatusOption } from "@/features/leads/api/leads";
import { isHeadRole } from "@/lib/shared/roles";
import { fetchEmployees, selectEmployees, selectEmployeesStatus } from "@/store/lookupsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  assignConversation,
  listConversationMessages,
  markConversationRead,
  sendConversationMessage,
  type ChatMessage,
  type ConversationSummary,
} from "./api";
import TemplatePicker from "./TemplatePicker";
import type { WhatsAppTemplate } from "@/features/whatsapp/api/templates";
import Spinner from "@/components/Spinner";

const POLL_MS = 60_000;

function parseIso(iso: string): Date {
  return new Date(iso.endsWith("Z") || iso.includes("+") ? iso : `${iso}Z`);
}

/** Free text is only allowed until the 24-hour window the server reports has run out. */
function windowLeft(expiresAt: string | null): number {
  return expiresAt ? parseIso(expiresAt).getTime() - Date.now() : 0;
}

function formatLeft(ms: number): string {
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : `${minutes}m left`;
}

/** The tick shown next to a message we sent. */
function tick(status: string): string {
  if (status === "read") return "✓✓ read";
  if (status === "delivered") return "✓✓ delivered";
  if (status === "failed") return "✗ failed";
  return "✓ sent";
}

export default function MessageThread({
  conversation,
  conversationId,
  liveTick,
  onRead,
  onSent,
  onChanged,
  onToggleInfo,
  detailsOpen,
}: {
  conversation: ConversationSummary | null;
  conversationId: number;
  liveTick: number;
  onRead: () => void;
  onSent: () => void;
  onChanged: () => void;
  onToggleInfo?: () => void;
  detailsOpen: boolean;
}) {
  const { token, user } = useAuth();
  const leadId = conversation?.lead_id ?? null;
  const leadName = conversation?.name ?? "Unknown";
  const phone = conversation?.wa_phone && !conversation.wa_phone.includes(".") ? `+${conversation.wa_phone}` : null;
  const status = conversation?.lead_status ?? "";
  const assignedTo = conversation?.owner_id ?? null;
  const assignedName = conversation?.owner_name ?? null;
  const dispatch = useAppDispatch();
  const employees = useAppSelector(selectEmployees);
  const employeesStatus = useAppSelector(selectEmployeesStatus);
  const head = isHeadRole(user?.role);
  const [statusOptions, setStatusOptions] = useState<LeadStatusOption[]>([]);
  const [headerBusy, setHeaderBusy] = useState(false);
  const [headerError, setHeaderError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [, setClock] = useState(0);
  const left = windowLeft(conversation?.window_expires_at ?? null);
  const windowOpen = left > 0;
  const [text, setText] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const page = await listConversationMessages(token, conversationId);
      const rows = page.items;
      setMessages(rows);
      setLoadError("");
      if (rows.some((m) => m.direction === "in" && !m.is_read)) {
        await markConversationRead(token, conversationId);
        onRead();
      }
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load messages.");
    } finally {
      setLoading(false);
    }
  }, [token, conversationId, onRead]);

  // Load now, again whenever the server says this chat changed, and slowly as a safety net.
  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load, liveTick]);

  // Keep the "time left" text and the Open/Expired badge honest while the page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => setClock((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    if (!token) return;
    listLeadStatuses(token).then(setStatusOptions).catch(() => setStatusOptions([]));
  }, [token]);

  useEffect(() => {
    if (head && token && employeesStatus === "idle") void dispatch(fetchEmployees(token));
  }, [head, token, employeesStatus, dispatch]);

  async function changeStatus(next: LeadStatus) {
    if (!token || leadId === null) return;
    setHeaderBusy(true); setHeaderError("");
    try {
      await updateLead(token, leadId, { status: next });
      onChanged();
    } catch (caught) {
      setHeaderError(caught instanceof ApiError ? caught.message : "Could not change status.");
    } finally {
      setHeaderBusy(false);
    }
  }

  async function changeAssignee(employeeId: number) {
    if (!token) return;
    setHeaderBusy(true); setHeaderError("");
    try {
      await assignConversation(token, conversationId, employeeId);
      onChanged();
    } catch (caught) {
      setHeaderError(caught instanceof ApiError ? caught.message : "Could not assign. Please try again.");
    } finally {
      setHeaderBusy(false);
    }
  }

  const assignable = employees.filter((e) => e.is_active && !e.deleted_at && !isHeadRole(e.role));

  const canSend = windowOpen && !sending && text.trim().length > 0;

  async function send() {
    if (!token || !canSend) return;
    setSending(true); setSendError("");
    try {
      const sent = await sendConversationMessage(token, conversationId, { message: text.trim() });
      setMessages((cur) => [...cur, sent]);
      setText("");
      onSent();
    } catch (caught) {
      setSendError(caught instanceof ApiError ? caught.message : "Message not sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  async function sendTemplate(template: WhatsAppTemplate, values: string[]) {
    if (!token) return;
    setSendError("");
    const sent = await sendConversationMessage(token, conversationId, { template_name: template.name, template_params: values });
    setMessages((cur) => [...cur, sent]);
    onSent();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Chat panel header */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[#EFEFF2] bg-white px-4 py-2.5">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F2F5] text-sm font-semibold text-[#54656F]">
          {leadName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-[#1A1C21]">{leadName}</p>
          {phone && <p className="truncate text-xs text-[#6B7080]">{phone}</p>}
        </div>
        {!loading && (windowOpen ? (
          <span className="shrink-0 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-xs font-medium text-[#15803D]">Open · {formatLeft(left)}</span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#FECACA] px-2.5 py-0.5 text-xs font-medium text-[#DC2626]">
            <Icon d={CLOCK_ICON} className="h-3.5 w-3.5" />
            Expired
          </span>
        ))}
        {onToggleInfo && (
          <IconButton label="Show or hide lead details" onClick={onToggleInfo} pressed={detailsOpen} className="text-[#7C3AED] hover:bg-[#F5F3FF]">
            <Icon d={PANEL_ICON} className="h-4 w-4" />
          </IconButton>
        )}
        <IconButton label="Refresh messages" onClick={() => void load()}>
          <Icon d={REFRESH_ICON} className="h-4 w-4" />
        </IconButton>
        {leadId !== null && <div className="relative shrink-0">
          <select
            aria-label="Lead status"
            value={status}
            disabled={headerBusy || statusOptions.length === 0}
            onChange={(e) => void changeStatus(e.target.value as LeadStatus)}
            className="h-7 min-h-0 w-auto appearance-none rounded-md border-0 bg-none bg-transparent py-0 pl-2 pr-6 text-xs font-semibold capitalize text-[#B7791F] shadow-none hover:bg-[#F0F2F5] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60"
          >
            {!statusOptions.some((s) => s.value === status) && <option value={status}>{status.replaceAll("_", " ")}</option>}
            {statusOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[#B7791F]"><Icon d={CHEVRON_ICON} className="h-3 w-3" /></span>
        </div>}
        {head && leadId !== null ? (
          <div className="relative shrink-0">
            <select
              aria-label="Assigned to"
              value={assignedTo ?? ""}
              disabled={headerBusy || employeesStatus === "loading"}
              onChange={(e) => { if (e.target.value) void changeAssignee(Number(e.target.value)); }}
              className="h-7 min-h-0 w-auto max-w-[180px] appearance-none truncate rounded-md border-0 bg-none bg-transparent py-0 pl-7 pr-6 text-xs font-semibold text-[#7C3AED] shadow-none hover:bg-[#F0F2F5] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-60"
            >
              {assignedTo === null && <option value="">Unassigned</option>}
              {assignable.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              {assignedTo !== null && !assignable.some((e) => e.id === assignedTo) && (
                <option value={assignedTo}>{assignedName ?? `Employee ${assignedTo}`}</option>
              )}
            </select>
            <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[#7C3AED]"><Icon d={USER_PLUS_ICON} className="h-3 w-3" /></span>
            <span className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 text-[#7C3AED]"><Icon d={CHEVRON_ICON} className="h-3 w-3" /></span>
          </div>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-[#7C3AED]">
            <Icon d={USER_PLUS_ICON} className="h-4 w-4" />
            {assignedName ?? "Unassigned"}
          </span>
        )}
        {headerError && <p role="alert" className="w-full text-xs text-red-700">{headerError}</p>}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#F7F8FA] bg-[url('/inbox-doodle.svg')] bg-repeat px-4 py-4">
        {loading && messages.length === 0 && (
          <div className="flex items-center justify-center gap-2 py-4">
            <Spinner size="sm" /><span className="text-sm text-gray-500">Loading messages…</span>
          </div>
        )}
        {loadError && (
          <div role="alert" className="mx-auto max-w-xs rounded-lg bg-white/90 px-4 py-3 text-center text-sm text-red-600">
            {loadError}
            <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">Retry</button>
          </div>
        )}
        {!loading && !loadError && messages.length === 0 && (
          <p className="mx-auto mt-10 max-w-[260px] rounded-lg bg-white/80 px-4 py-3 text-center text-sm text-[#4B5060]">
            No messages in this chat yet.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.direction === "out" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm shadow-sm sm:max-w-[75%] ${m.direction === "out" ? "bg-[#D9FDD3]" : "bg-white"}`}>
              {m.content_type === "template"
                ? <p className="italic text-[#3A3E4A]">Template: {m.template_name}</p>
                : m.body
                  ? <p className="whitespace-pre-wrap break-words text-[#111B21]">{m.body}</p>
                  : <p className="italic text-[#667781]">[{m.content_type}]</p>}
              {m.status === "failed" && (
                <p role="alert" className="mt-1 rounded bg-red-50 px-2 py-1 text-xs text-red-700">
                  Not delivered{m.error_message ? `: ${m.error_message}` : m.error_code ? ` (error ${m.error_code})` : ""}
                </p>
              )}
              <p className="mt-1 text-right text-[11px] text-[#667781]">
                {parseIso(m.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {m.direction === "out" && ` · ${tick(m.status)}`}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <div className="space-y-2 border-t border-[#EFEFF2] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {!loading && !windowOpen && (
          <p role="note" className="text-xs text-amber-800">More than 24 hours since the customer last wrote. WhatsApp only allows an approved template now: use the template button.</p>
        )}
        {sendError && <p role="alert" className="text-xs text-red-700">{sendError}</p>}
        <div className="flex items-center gap-1">
          <div className="flex shrink-0 items-center">
            <ComposerMenu label="Attach" icon={["m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"]}
              items={[
                { label: "Photo", icon: ["M3 3h18v18H3z", "M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", "M21 15l-5-5L5 21"] },
                { label: "Video", icon: ["M23 7l-7 5 7 5V7z", "M1 5h15v14H1z"] },
                { label: "Document", icon: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6"] },
                { label: "Voice note", icon: ["M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z", "M19 10v2a7 7 0 0 1-14 0v-2", "M12 19v4"] },
              ]} />
            <ComposerMenu label="More actions" icon={["M5 12h14", "M12 5v14"]}
              items={[
                { label: "Interactive message", icon: ["M4 4h16v12H5.2L4 17.2z", "M8 9h8", "M8 12h5"] },
                { label: "Quick replies", icon: ["M13 2L3 14h9l-1 8 10-12h-9z"] },
              ]} />
            <IconButton label="Use a template" onClick={() => setPickerOpen(true)}>
              <Icon d={["M3 3h18v7H3z", "M3 14h9v7H3z", "M16 14h5v7h-5z"]} />
            </IconButton>
            <IconButton label="Draft with AI (not available yet)" disabled><Icon d={["M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"]} /></IconButton>
          </div>

          <div className="min-w-0 flex-1">
            <textarea aria-label="WhatsApp message" rows={2} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
              placeholder="Type a message"
              className="w-full resize-none rounded-2xl border border-[#DEE1E5] bg-white px-4 py-2 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] md:text-sm" />
          </div>

          <button type="button" onClick={() => void send()} disabled={!canSend} aria-label="Send message" title="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0E7A4B] text-white hover:bg-[#0B6A41] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-50">
            {sending ? <Spinner size="xs" className="border-white/40 border-t-white" /> : <Icon d={["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"]} />}
          </button>
        </div>
        <p className="hidden text-[11px] text-[#6B7080] md:block">Ctrl+Enter to send</p>
      </div>
      <TemplatePicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSend={sendTemplate} />
    </div>
  );
}

const CLOCK_ICON = ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 6v6l4 2"];
const PANEL_ICON = ["M3 3h18v18H3z", "M15 3v18"];
const REFRESH_ICON = ["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", "M21 3v5h-5", "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", "M8 16H3v5"];
const CHEVRON_ICON = ["m6 9 6 6 6-6"];
const USER_PLUS_ICON = ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M19 8v6", "M22 11h-6"];

function Icon({ d, className = "h-5 w-5" }: { d: string[]; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      {d.map((path) => <path key={path} d={path} />)}
    </svg>
  );
}

type MenuItem = { label: string; icon: string[] };

/** Icon button that opens a small menu above it. Items are disabled until the backend supports them. */
function ComposerMenu({ label, icon, items }: { label: string; icon: string[]; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <IconButton label={label} pressed={open} onClick={() => setOpen((v) => !v)}>
        <Icon d={icon} />
      </IconButton>
      {open && (
        <div role="menu" aria-label={label} className="absolute bottom-11 left-0 z-20 w-52 rounded-xl border border-[#EFEFF2] bg-white py-1 shadow-lg">
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" disabled
              title="Not available yet"
              className="flex w-full cursor-not-allowed items-center gap-3 px-3 py-2 text-left text-sm text-[#8A8F99]">
              <Icon d={item.icon} className="h-4 w-4" />
              <span className="flex-1">{item.label}</span>
              <span className="text-[10px] uppercase tracking-wide text-[#AEB3BD]">Soon</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IconButton({ label, onClick, disabled, pressed, className = "", children }: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#54656F] hover:bg-[#F0F2F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${pressed ? "bg-[#E7F5EE] text-[#0E4D3A]" : ""} ${className}`}
    >
      {children}
    </button>
  );
}
