"use client";

/**
 * NoteBox — writes a private note in a chat. Only the team sees it: it is never sent to the customer,
 * so it works even when the 24-hour window is closed. Enter adds it, Shift+Enter makes a new line.
 */

import { useState } from "react";
import { Button, UiIcon } from "@/components/ui";

export default function NoteBox({ saving, error, onAdd }: { saving: boolean; error: string; /** Returns true when the note was saved, so the box can clear. */ onAdd: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");

  async function submit() {
    const value = text.trim();
    if (!value || saving) return;
    if (await onAdd(value)) setText("");
  }

  return (
    <div className="space-y-2">
      {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
      <div className="flex items-end gap-2 rounded-2xl bg-warning-50 p-2 ring-1 ring-warning-600/25">
        <textarea
          aria-label="Private note"
          rows={1}
          value={text}
          maxLength={4096}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void submit(); } }}
          placeholder="Write a note for your team. The customer will not see it."
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border-0 bg-white px-3 py-2.5 text-[15px] text-navy-900 outline-none ring-1 ring-navy-200/70 placeholder:text-navy-500 focus:ring-2 focus:ring-brand-600/40"
        />
        <Button variant="primary" leadingIcon={<UiIcon name="pencil" />} loading={saving} disabled={!text.trim() && !saving} onClick={() => void submit()}>Add note</Button>
      </div>
    </div>
  );
}
