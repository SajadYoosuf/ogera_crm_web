"use client";

import type { ApiQuickReply } from "../api";

export function QuickReplyPicker({
  replies,
  filter,
  onPick,
  onClose,
}: {
  replies: ApiQuickReply[];
  filter: string;
  onPick: (reply: ApiQuickReply) => void;
  onClose: () => void;
}) {
  const filtered = filter
    ? replies.filter(
        (r) =>
          r.shortcut.toLowerCase().includes(filter.toLowerCase()) ||
          r.title.toLowerCase().includes(filter.toLowerCase()),
      )
    : replies;

  if (filtered.length === 0) return null;

  return (
    <div
      role="listbox"
      aria-label="Quick replies"
      className="absolute bottom-full left-0 right-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-lg border border-[#DEE1E5] bg-white shadow-lg"
      onMouseDown={(e) => e.preventDefault()}   // keep textarea focused on item click
    >
      {filtered.map((qr) => (
        <button
          key={qr.id}
          role="option"
          type="button"
          onClick={() => { onPick(qr); onClose(); }}
          className="flex w-full items-baseline gap-2 px-3 py-2 text-left text-sm hover:bg-[#F4FBF7]"
        >
          <span className="shrink-0 font-semibold text-[#0E4D3A]">/{qr.shortcut}</span>
          <span className="min-w-0 truncate text-[#4B5060]">{qr.title}</span>
        </button>
      ))}
    </div>
  );
}
