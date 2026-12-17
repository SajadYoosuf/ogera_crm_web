"use client";

/**
 * Composer — the reply box under a chat.
 *
 * Inside the 24-hour window: text box, emoji, saved replies (type "/" or press the bolt) and a template button.
 * Outside it: WhatsApp allows templates only, so the box is replaced by one clear action.
 * Enter sends, Shift+Enter makes a new line (the way WhatsApp Web works on a computer).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Button, IconButton, Popover, UiIcon, cn } from "@/components/ui";
import { listQuickReplies, type QuickReply } from "./api";
import QuickRepliesModal from "./QuickRepliesModal";

const EMOJI = ["😀", "😊", "😂", "🙂", "😉", "😍", "🙏", "👍", "👌", "👏", "🙌", "💪", "🎉", "✅", "❌", "⭐", "❤️", "🔥", "📞", "📍", "📅", "⏰", "💰", "🎁", "🛒", "📦", "🚚", "🏠", "😅", "🤝"];

export default function Composer({
  windowOpen,
  sending,
  error,
  onSend,
  onTemplate,
}: {
  windowOpen: boolean;
  sending: boolean;
  error: string;
  /** Returns true when the message went, so the box can clear. */
  onSend: (text: string) => Promise<boolean>;
  onTemplate: () => void;
}) {
  const { token } = useAuth();
  const [text, setText] = useState("");
  const [replies, setReplies] = useState<QuickReply[]>([]);
  const [quickOpen, setQuickOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const [manageOpen, setManageOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listQuickReplies(token).then((r) => { if (!cancelled) setReplies(r.items); }).catch(() => { if (!cancelled) setReplies([]); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  const slash = text.startsWith("/") && !text.includes(" ") ? text.slice(1).toLowerCase() : null;
  const shown = useMemo(
    () => (slash !== null ? replies.filter((r) => r.shortcut.includes(slash) || r.title.toLowerCase().includes(slash)) : replies),
    [replies, slash],
  );
  const listOpen = slash !== null || quickOpen;

  function insert(value: string) {
    setText((cur) => (cur && !cur.startsWith("/") ? `${cur}${value}` : value));
    box.current?.focus();
  }

  async function submit() {
    const value = text.trim();
    if (!value || sending) return;
    if (await onSend(value)) setText("");
  }

  if (!windowOpen) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-warning-600/25 bg-warning-50 p-3.5 sm:flex-row sm:items-center">
        <UiIcon name="clock" className="size-5 shrink-0 text-warning-600" />
        <p role="note" className="min-w-0 flex-1 text-sm text-navy-800">
          More than 24 hours since the customer last wrote. WhatsApp only allows an approved template now: use the template button.
        </p>
        <Button variant="primary" leadingIcon={<UiIcon name="bag" />} onClick={onTemplate}>Use a template</Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
      {listOpen && (
        <ul aria-label="Saved replies" className="max-h-44 overflow-y-auto rounded-xl border border-navy-200 bg-white shadow-card">
          {shown.length === 0 && <li className="px-3 py-2.5 text-sm text-navy-500">{replies.length === 0 ? "No saved replies yet." : "No saved reply matches."}</li>}
          {shown.map((r) => (
            <li key={r.id}>
              <button type="button" onClick={() => { setText(r.body); setQuickOpen(false); box.current?.focus(); }}
                className="flex min-h-11 w-full items-baseline gap-2 px-3 py-2 text-left text-sm hover:bg-brand-50 focus-visible:bg-brand-50 focus-visible:outline-none">
                <span className="shrink-0 font-semibold text-navy-900">/{r.shortcut}</span>
                <span className="truncate text-navy-500">{r.body}</span>
              </button>
            </li>
          ))}
          <li className="border-t border-navy-100">
            <button type="button" onClick={() => { setManageOpen(true); setQuickOpen(false); }}
              className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-semibold text-brand-700 hover:bg-brand-50 focus-visible:bg-brand-50 focus-visible:outline-none">
              <UiIcon name="pencil" className="size-4" /> Manage saved replies
            </button>
          </li>
        </ul>
      )}
      <QuickRepliesModal open={manageOpen} onClose={() => setManageOpen(false)} replies={replies} onChanged={() => setReloadKey((n) => n + 1)} />
      <div className="flex items-end gap-1.5 sm:gap-2">
        <div className="flex shrink-0 items-center gap-0.5">
          <Popover
            open={emojiOpen}
            onOpenChange={setEmojiOpen}
            align="start"
            trigger={<IconButton label="Add emoji" icon="smile" />}
          >
            <div className="grid grid-cols-6 gap-1 p-1">
              {EMOJI.map((e) => (
                <button key={e} type="button" onClick={() => { insert(e); setEmojiOpen(false); }}
                  className="flex size-10 items-center justify-center rounded-lg text-xl hover:bg-navy-100 focus-visible:outline-2 focus-visible:outline-brand-600">{e}</button>
              ))}
            </div>
          </Popover>
          <IconButton label="Saved replies" icon="bolt" aria-pressed={quickOpen} className={cn(quickOpen && "bg-brand-50 text-brand-700")} onClick={() => setQuickOpen((v) => !v)} />
          <IconButton label="Send a template" icon="bag" onClick={onTemplate} />
        </div>
        <textarea
          ref={box}
          aria-label="WhatsApp message"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submit(); } }}
          placeholder="Type a message"
          className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border-0 bg-white px-4 py-2.5 text-[15px] text-navy-900 shadow-xs outline-none ring-1 ring-navy-200/70 placeholder:text-navy-500 focus:ring-2 focus:ring-brand-600/40"
        />
        <Button variant="primary" aria-label="Send message" title="Send message" className="size-11 rounded-full px-0! sm:size-11" loading={sending} disabled={!text.trim() && !sending} onClick={() => void submit()}>
          {!sending && <UiIcon name="send" className="size-[18px]" />}
          <span className="sr-only">Send</span>
        </Button>
      </div>
      <p className="hidden text-[11px] text-navy-500 md:block">Enter to send · Shift+Enter for a new line · type / for saved replies</p>
    </div>
  );
}
