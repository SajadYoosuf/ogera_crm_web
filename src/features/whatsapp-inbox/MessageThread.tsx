"use client";

/**
 * MessageThread — the centre panel: chat bubbles for one lead plus the reply composer.
 *
 * Mount it with key={leadId} so switching conversation resets all state.
 * Polls every 10 s while the tab is visible. New inbound messages are marked read
 * as soon as they are shown, then onRead() lets the parent refresh badges.
 * Meta only allows free text within 24 hours of the customer's last message;
 * outside that window a pre-approved template must be used.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listWhatsAppMessages, sendWhatsAppReply, type WhatsAppMessage } from "@/features/leads/api/leadSettings";
import { markConversationRead } from "./api";
import Spinner from "@/components/Spinner";

type Mode = "text" | "template";

const POLL_MS = 10_000;
const WINDOW_MS = 24 * 60 * 60 * 1000;

function parseIso(iso: string): Date {
  return new Date(iso.endsWith("Z") || iso.includes("+") ? iso : `${iso}Z`);
}

/** Free text is only allowed within 24 hours of the customer's last message. */
function isWindowOpen(rows: WhatsAppMessage[]): boolean {
  const lastInbound = [...rows].reverse().find((m) => m.direction === "in");
  return !!lastInbound && Date.now() - parseIso(lastInbound.created_at).getTime() < WINDOW_MS;
}

export default function MessageThread({
  leadId,
  leadName,
  phone,
  hasPhone,
  onRead,
  onSent,
  onToggleInfo,
}: {
  leadId: number;
  leadName: string;
  phone: string | null;
  hasPhone: boolean;
  onRead: () => void;
  onSent: () => void;
  onToggleInfo?: () => void;
}) {
  const { token } = useAuth();
  const [messages, setMessages] = useState<WhatsAppMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [windowOpen, setWindowOpen] = useState(true);
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [template, setTemplate] = useState("");
  const [params, setParams] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const rows = await listWhatsAppMessages(token, leadId);
      setMessages(rows);
      setWindowOpen(isWindowOpen(rows));
      setLoadError("");
      if (rows.some((m) => m.direction === "in" && !m.is_read)) {
        await markConversationRead(token, leadId);
        onRead();
      }
    } catch (caught) {
      setLoadError(caught instanceof ApiError ? caught.message : "Could not load messages.");
    } finally {
      setLoading(false);
    }
  }, [token, leadId, onRead]);

  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length]);

  const canSend = hasPhone && !sending && (mode === "text" ? text.trim().length > 0 : template.trim().length > 0);

  async function send() {
    if (!token || !canSend) return;
    setSending(true); setSendError("");
    try {
      const body = mode === "text"
        ? { message: text.trim() }
        : { template_name: template.trim(), template_params: params.split(",").map((p) => p.trim()).filter(Boolean) };
      const sent = await sendWhatsAppReply(token, leadId, body);
      setMessages((cur) => [...cur, sent]);
      setText(""); setParams("");
      onSent();
    } catch (caught) {
      setSendError(caught instanceof ApiError ? caught.message : "Message not sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Chat panel header */}
      <div className="flex shrink-0 items-center gap-3 border-b border-[#EFEFF2] bg-white px-4 py-2.5">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0E7A4B] text-sm font-bold text-white">
          {leadName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#1A1C21]">{leadName}</p>
          <div className="flex items-center gap-2">
            {phone && <p className="truncate text-xs text-[#6B7080]">{phone}</p>}
            {!loading && (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${windowOpen ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#FEF9C3] text-[#854D0E]"}`}>
                {windowOpen ? "Session open" : "Session expired"}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-label="Refresh messages"
          onClick={() => void load()}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DEE1E5] text-[#4B5060] hover:bg-[#F3F3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
        {onToggleInfo && (
          <button
            type="button"
            aria-label="Lead details"
            onClick={onToggleInfo}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DEE1E5] text-[#4B5060] hover:bg-[#F3F3F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] xl:hidden"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#EFEAE2] px-4 py-4">
        {loading && (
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
            No WhatsApp messages with this lead yet. Type a message below to start the conversation.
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
              <p className="mt-1 text-right text-[11px] text-[#667781]">
                {parseIso(m.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                {m.direction === "out" && ` · ${m.status}`}
              </p>
            </div>
          </div>
        ))}
        <div ref={bottom} />
      </div>

      <div className="space-y-2 border-t border-[#EFEFF2] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {!hasPhone && <p role="note" className="text-xs text-amber-800">This lead has no phone number, so WhatsApp messages cannot be sent.</p>}
        {hasPhone && mode === "text" && !loading && !windowOpen && (
          <p role="note" className="text-xs text-amber-800">More than 24 hours since the customer last wrote. Switch to Template to message them.</p>
        )}
        {sendError && <p role="alert" className="text-xs text-red-700">{sendError}</p>}
        <div className="flex items-end gap-1">
          <div className="flex shrink-0 items-center">
            <IconButton label="Attach file (not available yet)" disabled><Icon d={["m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"]} /></IconButton>
            <IconButton label="More actions (not available yet)" disabled><Icon d={["M5 12h14", "M12 5v14"]} /></IconButton>
            <IconButton label="Use a template" pressed={mode === "template"} onClick={() => setMode(mode === "template" ? "text" : "template")}>
              <Icon d={["M3 3h18v7H3z", "M3 14h9v7H3z", "M16 14h5v7h-5z"]} />
            </IconButton>
            <IconButton label="Draft with AI (not available yet)" disabled><Icon d={["M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"]} /></IconButton>
          </div>

          <div className="min-w-0 flex-1">
            {mode === "text" ? (
              <textarea aria-label="WhatsApp message" rows={2} value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void send(); } }}
                placeholder="Type a message"
                className="w-full resize-none rounded-2xl border border-[#DEE1E5] bg-white px-4 py-2 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] md:text-sm" />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <input aria-label="Template name" value={template} onChange={(e) => setTemplate(e.target.value)}
                  placeholder="Approved template name, e.g. welcome" className="h-10 rounded-2xl border border-[#DEE1E5] bg-white px-4 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] md:text-sm" />
                <input aria-label="Template values" value={params} onChange={(e) => setParams(e.target.value)}
                  placeholder="Values, comma-separated (optional)" className="h-10 rounded-2xl border border-[#DEE1E5] bg-white px-4 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] md:text-sm" />
              </div>
            )}
          </div>

          <button type="button" onClick={() => void send()} disabled={!canSend} aria-label="Send message" title="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0E7A4B] text-white hover:bg-[#0B6A41] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:opacity-50">
            {sending ? <Spinner size="xs" className="border-white/40 border-t-white" /> : <Icon d={["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"]} />}
          </button>
        </div>
        {mode === "text" && <p className="hidden text-[11px] text-[#6B7080] md:block">Ctrl+Enter to send</p>}
      </div>
    </div>
  );
}

function Icon({ d }: { d: string[] }) {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
      {d.map((path) => <path key={path} d={path} />)}
    </svg>
  );
}

function IconButton({ label, onClick, disabled, pressed, children }: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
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
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#54656F] hover:bg-[#F0F2F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent ${pressed ? "bg-[#E7F5EE] text-[#0E4D3A]" : ""}`}
    >
      {children}
    </button>
  );
}
