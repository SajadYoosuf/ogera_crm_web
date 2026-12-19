"use client";

/**
 * MessageThread — the centre column: who you are talking to, the conversation, and the reply box.
 *
 * Mount it with key={conversationId} so switching conversation resets all state.
 * Reloads when the parent's `liveTick` changes (the server said this chat changed) and, as a safety net,
 * every 60 s while the tab is visible. New inbound messages are marked read as soon as they are shown,
 * then onRead() lets the parent refresh badges.
 *
 * Meta only allows free text within 24 hours of the customer's last message. Inside that window the reply
 * box is a normal composer; outside it the box is replaced by one clear action: send an approved template.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { DropdownMenu, EmptyState, ErrorState, IconButton, PersonChip, SegmentedControl, SelectMenu, Skeleton, StatusPill, UiIcon, cn } from "@/components/ui";
import {
  addConversationNote,
  listConversationMessages,
  markConversationRead,
  sendConversationFile,
  sendConversationMessage,
  setConversationStatus,
  type ChatMessage,
  type ConversationSummary,
} from "./api";
import Composer from "./Composer";
import NoteBox from "./NoteBox";
import MessageMedia from "./MessageMedia";
import TemplatePicker from "./TemplatePicker";
import type { WhatsAppTemplate } from "@/features/whatsapp/api/templates";

const POLL_MS = 60_000;

function parseIso(iso: string): Date {
  return new Date(iso.endsWith("Z") || iso.includes("+") ? iso : `${iso}Z`);
}

/** Time left until the 24-hour window closes; zero or less means it has closed. */
function windowLeft(expiresAt: string | null): number {
  return expiresAt ? parseIso(expiresAt).getTime() - Date.now() : 0;
}

function formatLeft(ms: number): string {
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m left` : `${minutes}m left`;
}

const TIME = { hour: "2-digit", minute: "2-digit" } as const;

function dayLabel(d: Date): string {
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

/** "18 Dec, 10:54 am" for one step of a sent message. */
function stepTime(iso: string): string {
  return parseIso(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/** Sent / Delivered / Read times, only for the steps that really happened. */
function stepsText(m: ChatMessage): string {
  const steps: string[] = [];
  if (m.sent_at) steps.push(`Sent ${stepTime(m.sent_at)}`);
  if (m.delivered_at) steps.push(`Delivered ${stepTime(m.delivered_at)}`);
  if (m.read_at) steps.push(`Read ${stepTime(m.read_at)}`);
  return steps.join(" · ");
}

/** What happened to a message we sent, as a tick plus a word (the word is for screen readers and colour-blind users). Hover for the times. */
function Ticks({ m }: { m: ChatMessage }) {
  const status = m.status;
  if (status === "failed") return <span className="font-medium text-danger-600">Not delivered</span>;
  const read = status === "read";
  const double = read || status === "delivered";
  const times = stepsText(m);
  return (
    <span className={cn("inline-flex items-center gap-1", read ? "text-[#53BDEB]" : "text-[#667781]")} title={times || undefined}>
      <UiIcon name="check" className={cn("size-3.5", double && "-mr-2.5")} />
      {double && <UiIcon name="check" className="size-3.5" />}
      <span className="sr-only">{times || status}</span>
    </span>
  );
}

/** A private note: full width, yellow, with who wrote it. The customer never gets it. */
function NoteBubble({ m }: { m: ChatMessage }) {
  return (
    <div className="flex justify-center">
      <div className="w-full max-w-[85%] rounded-xl bg-warning-50 px-3 py-2 text-[14.5px] leading-[1.35] text-navy-900 ring-1 ring-warning-600/25 sm:max-w-[65%]">
        <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-warning-600">
          <UiIcon name="pencil" className="size-3.5 shrink-0" />
          <span className="truncate">Private note · {m.sent_by_name ?? "Team"}</span>
        </p>
        <p className="whitespace-pre-wrap break-words">{m.body}</p>
        <p className="mt-1 flex items-center justify-between gap-3 text-[11px] text-navy-500"><span>Only your team can see this</span><span>{parseIso(m.created_at).toLocaleTimeString("en-IN", TIME)}</span></p>
      </div>
    </div>
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  if (m.direction === "note") return <NoteBubble m={m} />;
  const out = m.direction === "out";
  const failed = m.status === "failed";
  return (
    <div className={cn("flex", out ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-2.5 py-1.5 text-[14.5px] leading-[1.35] shadow-[0_1px_0.5px_rgb(11_20_26/13%)] sm:max-w-[65%]",
          out ? "rounded-tr-none bg-[#D9FDD3] text-[#111B21]" : "rounded-tl-none bg-white text-[#111B21]",
          failed && "bg-danger-50 ring-1 ring-danger-200",
        )}
      >
        {m.reply_to && (
          <p className="mb-1.5 truncate rounded-md border-l-2 border-brand-600/50 bg-black/[0.04] px-2 py-1 text-xs text-navy-600">{m.reply_to.text}</p>
        )}
        {m.content_type === "template" && (
          <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-navy-500">
            <UiIcon name="bag" className="size-3.5 shrink-0" />
            <span className="truncate">Template · {m.template_name}</span>
          </p>
        )}
        {m.has_media && <MessageMedia message={m} />}
        {m.body && !(m.has_media && /^\[.*\]$/.test(m.body)) ? (
          <p className="whitespace-pre-wrap break-words">{m.body}</p>
        ) : m.has_media ? null : (
          <p className="italic text-navy-500">[{m.content_type}]</p>
        )}
        {failed && (
          <p role="alert" className="mt-1.5 text-xs text-danger-600">
            Not delivered{m.error_message ? `: ${m.error_message}` : m.error_code ? ` (error ${m.error_code})` : ""}
          </p>
        )}
        <p className="-mb-0.5 mt-0.5 flex items-center justify-end gap-1 text-[11px] text-[#667781]">
          {parseIso(m.created_at).toLocaleTimeString("en-IN", TIME)}
          {out && <Ticks m={m} />}
        </p>
      </div>
    </div>
  );
}

export default function MessageThread({
  conversation,
  conversationId,
  liveTick,
  onRead,
  onSent,
  onChanged,
  onBack,
  onToggleInfo,
  detailsOpen,
}: {
  conversation: ConversationSummary | null;
  conversationId: number;
  liveTick: number;
  onRead: () => void;
  onSent: () => void;
  onChanged: () => void;
  onBack?: () => void;
  onToggleInfo?: () => void;
  detailsOpen: boolean;
}) {
  const { token } = useAuth();
  const leadName = conversation?.name ?? "Unknown";
  const phone = conversation?.wa_phone && !conversation.wa_phone.includes(".") ? `+${conversation.wa_phone}` : null;
  const assignedName = conversation?.owner_name ?? null;
  const [headerError, setHeaderError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [, setClock] = useState(0);
  const left = windowLeft(conversation?.window_expires_at ?? null);
  const windowOpen = left > 0;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [noting, setNoting] = useState(false);
  const [noteError, setNoteError] = useState("");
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

  // Keep the "time left" text and the Open/Closed badge honest while the page stays open.
  useEffect(() => {
    const timer = window.setInterval(() => setClock((n) => n + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length]);

  async function changeChatStatus(next: string) {
    if (!token) return;
    setHeaderError("");
    try {
      await setConversationStatus(token, conversationId, next as ConversationSummary["status"]);
      onChanged();
    } catch (caught) {
      setHeaderError(caught instanceof ApiError ? caught.message : "Could not change the chat status.");
    }
  }

  async function send(text: string): Promise<boolean> {
    if (!token || sending) return false;
    setSending(true); setSendError("");
    try {
      const sent = await sendConversationMessage(token, conversationId, { message: text });
      setMessages((cur) => [...cur, sent]);
      onSent();
      return true;
    } catch (caught) {
      setSendError(caught instanceof ApiError ? caught.message : "Message not sent. Please try again.");
      return false;
    } finally {
      setSending(false);
    }
  }

  async function addNote(text: string): Promise<boolean> {
    if (!token || noting) return false;
    setNoting(true); setNoteError("");
    try {
      const note = await addConversationNote(token, conversationId, text);
      setMessages((cur) => [...cur, note]);
      return true;
    } catch (caught) {
      setNoteError(caught instanceof ApiError ? caught.message : "The note was not saved. Please try again.");
      return false;
    } finally {
      setNoting(false);
    }
  }

  async function sendFile(file: File, caption: string): Promise<boolean> {
    if (!token) return false;
    setSendError("");
    try {
      const sent = await sendConversationFile(token, conversationId, file, caption);
      setMessages((cur) => [...cur, sent]);
      onSent();
      return true;
    } catch (caught) {
      setSendError(caught instanceof ApiError ? caught.message : "File not sent. Please try again.");
      return false;
    }
  }

  async function sendTemplate(template: WhatsAppTemplate, values: string[]) {
    if (!token) return;
    setSendError("");
    const sent = await sendConversationMessage(token, conversationId, { template_name: template.name, template_params: values });
    setMessages((cur) => [...cur, sent]);
    onSent();
  }

  // Messages grouped under a day heading
  const rows: ({ kind: "day"; key: string; label: string } | { kind: "msg"; key: string; m: ChatMessage })[] = [];
  let lastDay = "";
  for (const m of messages) {
    const d = parseIso(m.created_at);
    const day = d.toDateString();
    if (day !== lastDay) { rows.push({ kind: "day", key: `d-${day}`, label: dayLabel(d) }); lastDay = day; }
    rows.push({ kind: "msg", key: `m-${m.id}`, m });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-navy-100 bg-[#F0F2F5] px-3 py-2.5 sm:px-4">
        {onBack && (
          <IconButton label="Back to conversations" icon="arrow" size="sm" onClick={onBack} className="rotate-180 lg:hidden" />
        )}
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#DFE5E7] text-sm font-semibold text-[#54656F]">
          {leadName.replace(/^\+/, "").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate text-[15px] font-semibold text-navy-900">{leadName}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-navy-500">
            {phone && <span>{phone}</span>}
            {!loading && (windowOpen
              ? <StatusPill tone="success" size="sm">Open · {formatLeft(left)}</StatusPill>
              : <StatusPill tone="neutral" size="sm">Window closed</StatusPill>)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <PersonChip name={assignedName} className="hidden sm:inline-flex" />
          <SelectMenu
            aria-label="Chat status"
            value={conversation?.status ?? "open"}
            onValueChange={(v) => void changeChatStatus(v)}
            className="h-9 min-h-9 w-32"
            options={[
              { value: "open", label: "Open", description: "Needs a reply or is being handled" },
              { value: "pending", label: "Pending", description: "Waiting for the customer" },
              { value: "closed", label: "Closed", description: "Done. Reopens if they write again" },
            ]}
          />
          <DropdownMenu
            label="Chat actions"
            trigger={<IconButton label="More actions" icon="dots" size="sm" />}
            items={[
              { key: "refresh", label: "Refresh messages", icon: <UiIcon name="refresh" className="size-4" />, onSelect: () => void load() },
              ...(onToggleInfo ? [{ key: "info", label: detailsOpen ? "Hide customer details" : "Show customer details", icon: <UiIcon name="user" className="size-4" />, onSelect: onToggleInfo }] : []),
            ]}
          />
        </div>
        {headerError && <p role="alert" className="w-full text-xs text-danger-600">{headerError}</p>}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-[#EFEAE2] bg-[radial-gradient(rgb(11_20_26/4%)_1px,transparent_1px)] [background-size:18px_18px] px-3 py-4 sm:px-[7%]">
        {loading && messages.length === 0 && (
          <div aria-label="Loading messages" className="space-y-3">
            <Skeleton className="h-10 w-1/2 rounded-2xl" />
            <Skeleton className="ml-auto h-10 w-2/5 rounded-2xl" />
            <Skeleton className="h-10 w-3/5 rounded-2xl" />
          </div>
        )}
        {loadError && <ErrorState title="Couldn't load messages" description={loadError} onRetry={() => void load()} className="mx-auto max-w-sm bg-white py-8" />}
        {!loading && !loadError && messages.length === 0 && (
          <EmptyState icon="inbox" title="No messages in this chat yet." className="py-10" />
        )}
        {rows.map((row) => row.kind === "day" ? (
          <div key={row.key} className="flex justify-center py-1">
            <span className="rounded-lg bg-white/95 px-3 py-1 text-[12px] font-medium uppercase text-[#54656F] shadow-[0_1px_0.5px_rgb(11_20_26/13%)]">{row.label}</span>
          </div>
        ) : <Bubble key={row.key} m={row.m} />)}
        <div ref={bottom} />
      </div>

      <div className="shrink-0 bg-[#F0F2F5] p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4">
        {loading && messages.length === 0 ? null : (
          <div className="space-y-2">
            <SegmentedControl
              label="Reply or private note"
              value={mode}
              onValueChange={(v) => setMode(v as "reply" | "note")}
              options={[{ value: "reply", label: "Reply to customer" }, { value: "note", label: "Private note" }]}
            />
            {mode === "note"
              ? <NoteBox saving={noting} error={noteError} onAdd={addNote} />
              : <Composer windowOpen={windowOpen} sending={sending} error={sendError} onSend={send} onSendFile={sendFile} onTemplate={() => setPickerOpen(true)} />}
          </div>
        )}
      </div>
      <TemplatePicker open={pickerOpen} onClose={() => setPickerOpen(false)} onSend={sendTemplate} />
    </div>
  );
}
