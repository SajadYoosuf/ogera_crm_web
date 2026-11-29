"use client";

import { useState } from "react";
import { useTags } from "../hooks/useTags";
import type { Tag } from "../api/tags";

const PRESET_COLOURS = [
  "#ef4444", // red
  "#f97316", // orange
  "#f59e0b", // amber
  "#16a34a", // green (default)
  "#06b6d4", // cyan
  "#3b82f6", // blue
  "#8b5cf6", // violet
  "#ec4899", // pink
];

function TagChip({ tag, onDelete }: { tag: Tag; onDelete: () => void }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
      style={{
        backgroundColor: `${tag.colour}20`,
        color: tag.colour,
        border: `1px solid ${tag.colour}40`,
      }}
    >
      <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: tag.colour }} />
      {tag.name}
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Remove ${tag.name}`}
        className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100 hover:bg-black/10 transition-opacity"
      >
        <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </span>
  );
}

export default function TagManager() {
  const { items, isLoading, error, create, remove } = useTags();

  const [newName, setNewName] = useState("");
  const [selectedColour, setSelectedColour] = useState(PRESET_COLOURS[3]);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tagToDelete = items.find((t) => t.id === confirmDeleteId) ?? null;

  async function handleCreate() {
    if (!newName.trim()) return;
    setCreateError("");
    setSaving(true);
    try {
      await create({ name: newName.trim(), colour: selectedColour });
      setNewName("");
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create tag.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDeleteId) return;
    setDeleting(true);
    try {
      await remove(confirmDeleteId);
      setConfirmDeleteId(null);
    } catch (err) {
      // keep dialog open and show error inline
      setCreateError(err instanceof Error ? err.message : "Failed to delete tag.");
      setDeleting(false);
    }
    setDeleting(false);
  }

  return (
    <div className="space-y-6">
      {/* Existing tags */}
      <div className="bg-white rounded-xl border p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">Existing tags</h3>
        {isLoading && <p className="text-sm text-gray-500">Loading…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!isLoading && items.length === 0 && (
          <p className="text-sm text-gray-400">No tags yet. Create the first one below.</p>
        )}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {items.map((tag) => (
              <TagChip key={tag.id} tag={tag} onDelete={() => setConfirmDeleteId(tag.id)} />
            ))}
          </div>
        )}
      </div>

      {/* Create */}
      <div className="bg-white rounded-xl border p-5">
        <h3 className="text-sm font-semibold text-gray-800 mb-3">Create a tag</h3>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") void handleCreate(); }}
            placeholder="Tag name (max 40 chars)"
            maxLength={40}
            disabled={saving}
            className="flex-1 min-w-[180px] border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0e4d3a]/30"
          />
          {/* Colour swatches */}
          <div className="flex gap-1.5">
            {PRESET_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Use colour ${c}`}
                aria-pressed={selectedColour === c}
                onClick={() => setSelectedColour(c)}
                className={`size-6 rounded-md transition-transform hover:scale-110 ${selectedColour === c ? "outline outline-2 outline-offset-2 outline-[#0e4d3a]" : ""}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={saving || !newName.trim()}
            className="px-4 py-2 bg-[#0e4d3a] text-white text-sm font-medium rounded-lg hover:bg-[#0d4234] disabled:opacity-40"
          >
            {saving ? "Adding…" : "Add tag"}
          </button>
        </div>
        {/* Preview chip */}
        {newName.trim() && (
          <div className="mt-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium"
              style={{
                backgroundColor: `${selectedColour}20`,
                color: selectedColour,
                border: `1px solid ${selectedColour}40`,
              }}
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: selectedColour }} />
              {newName.trim()}
            </span>
          </div>
        )}
        {createError && <p className="mt-2 text-sm text-red-600">{createError}</p>}
      </div>

      {/* Delete confirmation modal */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setConfirmDeleteId(null)}>
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-semibold text-gray-900 mb-2">Delete tag</h3>
            <p className="text-sm text-gray-600 mb-5">
              Delete <strong>{tagToDelete?.name}</strong>? It will be removed from all leads and contacts.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                disabled={deleting}
                className="px-4 py-2 border rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
