"use client";

/**
 * ReplyBox — the composer under the thread.
 * Mount it with key={conversationId} so switching conversation clears it.
 * Meta only allows free text within 24 hours of the customer's last message;
 * outside that window the textarea is disabled and only templates can be sent.
 */

import { useRef, useState } from "react";
import { ApiError } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";
import { listQuickReplies, type ApiQuickReply } from "./api";
import { QuickReplyPicker } from "./components/QuickReplyPicker";
import { ReplyQuote } from "./components/reply-quote";
import type { Message } from "./components/types";

type Mode = "text" | "template";

export type ReplyBody = {
  message?: string;
  template_name?: string;
  template_params?: string[];
  reply_to_wamid?: string;
};

export default function ReplyBox({
  windowOpen,
  onSend,
  replyTo = null,
  onClearReply,
}: {
  windowOpen: boolean;
  onSend: (body: ReplyBody) => Promise<void>;
  replyTo?: Message | null;
  onClearReply?: () => void;
}) {
  const { token } = useAuth();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [template, setTemplate] = useState("");
  const [params, setParams] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [quickReplies, setQuickReplies] = useState<ApiQuickReply[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState("");
  const repliesLoadedRef = useRef(false);

  const textDisabled = mode === "text" && !windowOpen;
  const canSend =
    !sending &&
    !textDisabled &&
    (mode === "text" ? text.trim().length > 0 : template.trim().length > 0);

  function handleTextChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    const val = e.target.value;
    setText(val);
    if (val.startsWith("/") && token) {
      const filter = val.slice(1);
      setPickerFilter(filter);
      if (!repliesLoadedRef.current) {
        repliesLoadedRef.current = true;
        void listQuickReplies(token).then((r) => setQuickReplies(r.items)).catch(() => {});
      }
      setPickerOpen(true);
    } else {
      setPickerOpen(false);
    }
  }

  async function send() {
    if (!canSend) return;
    setSending(true);
    setSendError("");
    try {
      const body: ReplyBody =
        mode === "text"
          ? {
              message: text.trim(),
              ...(replyTo?.wamid ? { reply_to_wamid: replyTo.wamid } : {}),
            }
          : {
              template_name: template.trim(),
              template_params: params
                .split(",")
                .map((p) => p.trim())
                .filter(Boolean),
            };
      await onSend(body);
      setText("");
      setParams("");
      onClearReply?.();
    } catch (caught) {
      setSendError(
        caught instanceof ApiError
          ? caught.message
          : "Message not sent. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-[#EFEFF2] bg-white px-4 py-3">
      {/* Reply-to quote strip */}
      {replyTo && onClearReply && mode === "text" && (
        <ReplyQuote
          authorLabel={
            replyTo.sender_type === "agent" ? "You" : "Customer"
          }
          preview={replyTo.content_text ?? ""}
          onDismiss={onClearReply}
        />
      )}
      {/* 24-hour window warning */}
      {mode === "text" && !windowOpen && (
        <p className="text-xs text-[#9A5B00]">
          More than 24 hours since the customer last wrote. Switch to Template
          to message them.
        </p>
      )}
      <div className="flex gap-1.5 text-xs font-semibold" role="tablist" aria-label="Message type">
        {(["text", "template"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`rounded-full px-3 py-1 ${
              mode === m
                ? "bg-[#0E4D3A] text-white"
                : "bg-[#F3F3F5] text-[#4B5060]"
            }`}
          >
            {m === "text" ? "Message" : "Template"}
          </button>
        ))}
      </div>
      {mode === "text" ? (
        <div className="relative">
          {pickerOpen && (
            <QuickReplyPicker
              replies={quickReplies}
              filter={pickerFilter}
              onPick={(qr) => { setText(qr.body); setPickerOpen(false); }}
              onClose={() => setPickerOpen(false)}
            />
          )}
          <textarea
            aria-label="WhatsApp message"
            rows={2}
            value={text}
            onChange={handleTextChange}
            onKeyDown={(e) => { if (e.key === "Escape") setPickerOpen(false); }}
            disabled={textDisabled}
            placeholder={
              textDisabled
                ? "Reply window closed — use a Template"
                : "Type a message, or / for quick replies"
            }
            className="w-full resize-none rounded-lg border border-[#DEE1E5] px-3 py-2 text-base sm:text-sm disabled:cursor-not-allowed disabled:bg-[#F7F7F9] disabled:text-[#9BA3AF]"
          />
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            aria-label="Template name"
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder="Approved template name, e.g. welcome"
            className="rounded-lg border border-[#DEE1E5] px-3 py-2 text-base sm:text-sm"
          />
          <input
            aria-label="Template values"
            value={params}
            onChange={(e) => setParams(e.target.value)}
            placeholder="Values, comma-separated (optional)"
            className="rounded-lg border border-[#DEE1E5] px-3 py-2 text-base sm:text-sm"
          />
        </div>
      )}
      {sendError && (
        <p role="alert" className="text-xs text-red-600">
          {sendError}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => void send()}
          disabled={!canSend}
          aria-busy={sending}
          className="h-9 rounded-lg bg-[#0E7A4F] px-4 text-sm font-semibold text-white hover:bg-[#0E4D3A] disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
}
