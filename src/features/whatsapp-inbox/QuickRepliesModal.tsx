"use client";

/**
 * QuickRepliesModal — add, edit and delete saved replies (the snippets staff insert by typing /shortcut).
 * The server allows changes only for people who may edit WhatsApp settings; others see its message.
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { Button, EmptyState, IconButton, Input, Modal, Textarea, UiIcon, toast } from "@/components/ui";
import { createQuickReply, deleteQuickReply, updateQuickReply, type QuickReply } from "./api";

export default function QuickRepliesModal({ open, onClose, replies, onChanged }: { open: boolean; onClose: () => void; replies: QuickReply[]; onChanged: () => void }) {
  const { token } = useAuth();
  const [editing, setEditing] = useState<QuickReply | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function start(target: QuickReply | "new") {
    setEditing(target);
    setTitle(target === "new" ? "" : target.title);
    setShortcut(target === "new" ? "" : target.shortcut);
    setBody(target === "new" ? "" : target.body);
    setError("");
  }

  function close() { setEditing(null); setError(""); onClose(); }

  async function save() {
    if (!token || !editing) return;
    setBusy(true); setError("");
    const input = { title: title.trim(), shortcut: shortcut.trim().toLowerCase().replace(/^\//, ""), body: body.trim() };
    try {
      if (editing === "new") await createQuickReply(token, input);
      else await updateQuickReply(token, editing.id, input);
      toast.success("Quick reply saved.");
      setEditing(null);
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(reply: QuickReply) {
    if (!token) return;
    setBusy(true); setError("");
    try {
      await deleteQuickReply(token, reply.id);
      toast.success("Quick reply deleted.");
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not delete. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const valid = title.trim() && /^[a-z0-9_-]+$/.test(shortcut.trim().toLowerCase().replace(/^\//, "")) && body.trim();

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      title={editing ? (editing === "new" ? "New saved reply" : "Edit saved reply") : "Saved replies"}
      description={editing ? undefined : "Type / in the reply box and the shortcut to use one."}
      footer={editing ? (
        <>
          <Button onClick={() => setEditing(null)} disabled={busy}>Back</Button>
          <Button variant="primary" onClick={() => void save()} disabled={!valid} loading={busy}>Save</Button>
        </>
      ) : (
        <Button variant="primary" leadingIcon={<UiIcon name="plus" />} onClick={() => start("new")}>New saved reply</Button>
      )}
    >
      {editing ? (
        <div className="space-y-4">
          <Input label="Name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Greeting" maxLength={100} required />
          <Input label="Shortcut" value={shortcut} onChange={(e) => setShortcut(e.target.value)} placeholder="hello" hint="Letters, numbers, - and _ only. You type /hello to use it." maxLength={30} required leading={<span className="text-navy-500">/</span>} />
          <Textarea label="Message" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Hi! Thanks for writing to us. How can we help?" rows={5} required />
          {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
        </div>
      ) : (
        <div>
          {error && <p role="alert" className="mb-3 text-sm text-danger-600">{error}</p>}
          {replies.length === 0 ? (
            <EmptyState icon="bolt" title="No saved replies yet" description="Save the answers you type again and again, like a greeting or your opening hours." className="py-8" />
          ) : (
            <ul className="divide-y divide-navy-100 rounded-xl border border-navy-200">
              {replies.map((r) => (
                <li key={r.id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-navy-900">{r.title} <span className="font-normal text-navy-500">/{r.shortcut}</span></p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-navy-500">{r.body}</p>
                  </div>
                  <IconButton label={`Edit ${r.title}`} icon="pencil" size="sm" onClick={() => start(r)} />
                  <IconButton label={`Delete ${r.title}`} icon="trash" size="sm" disabled={busy} onClick={() => void remove(r)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
