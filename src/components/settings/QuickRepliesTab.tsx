"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import {
  listQuickReplies,
  createQuickReply,
  updateQuickReply,
  deleteQuickReply,
  type ApiQuickReply,
  type ApiQuickReplyInput,
} from "@/features/whatsapp-inbox/api";

type FormState = { title: string; shortcut: string; body: string };
const EMPTY: FormState = { title: "", shortcut: "", body: "" };

function toInput(qr: ApiQuickReply): FormState {
  return { title: qr.title, shortcut: qr.shortcut, body: qr.body };
}

export default function QuickRepliesTab() {
  const { token } = useAuth();
  const [items, setItems] = useState<ApiQuickReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<ApiQuickReply | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setListError("");
    try {
      const { items: rows } = await listQuickReplies(token);
      setItems(rows);
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : "Could not load quick replies.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  function openCreate() {
    setForm(EMPTY);
    setFormError("");
    setCreateOpen(true);
    setEditItem(null);
  }

  function openEdit(qr: ApiQuickReply) {
    setForm(toInput(qr));
    setFormError("");
    setEditItem(qr);
    setCreateOpen(false);
  }

  function closeForm() {
    setCreateOpen(false);
    setEditItem(null);
    setFormError("");
  }

  async function handleSave() {
    if (!token) return;
    if (!form.title.trim() || !form.shortcut.trim() || !form.body.trim()) {
      setFormError("Title, shortcut and message are required.");
      return;
    }
    const input: ApiQuickReplyInput = {
      title: form.title.trim(),
      shortcut: form.shortcut.trim().toLowerCase().replace(/^\//, ""),
      body: form.body.trim(),
    };
    setSaving(true);
    setFormError("");
    try {
      if (editItem) {
        const updated = await updateQuickReply(token, editItem.id, input);
        setItems((prev) => prev.map((r) => (r.id === editItem.id ? updated : r)));
      } else {
        const created = await createQuickReply(token, input);
        setItems((prev) => [...prev, created].sort((a, b) => a.shortcut.localeCompare(b.shortcut)));
      }
      closeForm();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!token || deleteId === null) return;
    setDeleting(true);
    try {
      await deleteQuickReply(token, deleteId);
      setItems((prev) => prev.filter((r) => r.id !== deleteId));
      setDeleteId(null);
    } catch (err) {
      setListError(err instanceof ApiError ? err.message : "Could not delete. Please try again.");
      setDeleteId(null);
    } finally {
      setDeleting(false);
    }
  }

  const isFormOpen = createOpen || editItem !== null;

  return (
    <div className="max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-[#8A8F9C]">
          Type <span className="font-mono font-semibold text-[#0E4D3A]">/</span> in the reply box to insert a saved snippet.
        </p>
        {!isFormOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="h-8 rounded-lg bg-[#0E7A4F] px-3 text-sm font-semibold text-white hover:bg-[#0E4D3A]"
          >
            + Add reply
          </button>
        )}
      </div>

      {/* Inline create / edit form */}
      {isFormOpen && (
        <div className="rounded-xl border border-[#DEE1E5] bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-[#1A1C21]">
            {editItem ? "Edit quick reply" : "New quick reply"}
          </h3>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5060]" htmlFor="qr-title">
                Title <span className="text-[#8A8F9C] font-normal">(shown in the picker)</span>
              </label>
              <input
                id="qr-title"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                maxLength={100}
                placeholder="e.g. Price list"
                className="w-full rounded-lg border border-[#DEE1E5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5060]" htmlFor="qr-shortcut">
                Shortcut <span className="text-[#8A8F9C] font-normal">(type after /)</span>
              </label>
              <div className="flex items-center gap-1">
                <span className="text-sm font-semibold text-[#0E4D3A]">/</span>
                <input
                  id="qr-shortcut"
                  value={form.shortcut}
                  onChange={(e) => setForm((f) => ({ ...f, shortcut: e.target.value.replace(/[^a-z0-9_-]/gi, "").toLowerCase() }))}
                  maxLength={30}
                  placeholder="price"
                  className="flex-1 rounded-lg border border-[#DEE1E5] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4B5060]" htmlFor="qr-body">
                Message
              </label>
              <textarea
                id="qr-body"
                rows={4}
                value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                placeholder="The full message text inserted when staff select this reply"
                className="w-full resize-none rounded-lg border border-[#DEE1E5] px-3 py-2 text-sm"
              />
            </div>
            {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={closeForm} className="h-8 rounded-lg border border-[#DEE1E5] px-3 text-sm text-[#4B5060] hover:bg-[#F3F3F5]">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                aria-busy={saving}
                className="h-8 rounded-lg bg-[#0E7A4F] px-3 text-sm font-semibold text-white hover:bg-[#0E4D3A] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <p className="text-sm text-[#8A8F9C]">Loading…</p>
      ) : listError ? (
        <p role="alert" className="text-sm text-red-600">{listError}</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#DEE1E5] p-6 text-center text-sm text-[#8A8F9C]">
          No quick replies yet. Add one above.
        </p>
      ) : (
        <ul className="space-y-2" role="list">
          {items.map((qr) => (
            <li key={qr.id} className="flex items-start gap-3 rounded-xl border border-[#E5E7EA] bg-white px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-[#0E4D3A]">/{qr.shortcut}</span>
                  <span className="text-sm text-[#1A1C21]">{qr.title}</span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#8A8F9C]">{qr.body}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(qr)}
                  className="h-7 rounded-lg border border-[#DEE1E5] px-2.5 text-xs text-[#4B5060] hover:bg-[#F3F3F5]"
                >
                  Edit
                </button>
                {deleteId === qr.id ? (
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-[#8A8F9C]">Delete?</span>
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      disabled={deleting}
                      className="h-7 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Yes
                    </button>
                    <button type="button" onClick={() => setDeleteId(null)} className="h-7 rounded-lg border border-[#DEE1E5] px-2.5 text-xs text-[#4B5060] hover:bg-[#F3F3F5]">
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteId(qr.id)}
                    className="h-7 rounded-lg border border-[#DEE1E5] px-2.5 text-xs text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
