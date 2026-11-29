"use client";
/**
 * Inline tag picker — shows current tags on a lead or contact, lets users add/remove them.
 * Usage:
 *   <TagPicker entityType="lead" entityId={lead.id} />
 *   <TagPicker entityType="contact" entityId={contact.id} />
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { type Tag, listTags, getLeadTags, addLeadTag, removeLeadTag, getContactTags, addContactTag, removeContactTag } from "../api/tags";

interface Props {
  entityType: "lead" | "contact";
  entityId: number;
  /** If true the user cannot add/remove tags (e.g. staff with no write permission). */
  readOnly?: boolean;
}

export default function TagPicker({ entityType, entityId, readOnly = false }: Props) {
  const { token } = useAuth();
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [assigned, setAssigned] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [all, current] = await Promise.all([
        listTags(token),
        entityType === "lead" ? getLeadTags(token, entityId) : getContactTags(token, entityId),
      ]);
      setAllTags(all.items);
      setAssigned(current);
    } catch {
      // silent — not critical
    } finally {
      setLoading(false);
    }
  }, [token, entityType, entityId]);

  useEffect(() => { void load(); }, [load]);

  // close dropdown on outside click
  useEffect(() => {
    function onOut(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onOut);
    return () => document.removeEventListener("mousedown", onOut);
  }, []);

  const isAssigned = (tagId: number) => assigned.some((t) => t.id === tagId);

  async function toggle(tag: Tag) {
    if (!token || busy !== null) return;
    setBusy(tag.id);
    try {
      if (isAssigned(tag.id)) {
        if (entityType === "lead") await removeLeadTag(token, entityId, tag.id);
        else await removeContactTag(token, entityId, tag.id);
        setAssigned((prev) => prev.filter((t) => t.id !== tag.id));
      } else {
        if (entityType === "lead") await addLeadTag(token, entityId, tag.id);
        else await addContactTag(token, entityId, tag.id);
        setAssigned((prev) => [...prev, tag].sort((a, b) => a.name.localeCompare(b.name)));
      }
    } catch {
      // silent
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <span className="text-xs text-gray-400">Loading tags…</span>;

  return (
    <div ref={ref} className="relative inline-flex flex-wrap gap-1.5 items-center">
      {/* Current tags */}
      {assigned.map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
          style={{ backgroundColor: `${tag.colour}20`, color: tag.colour, border: `1px solid ${tag.colour}40` }}
        >
          <span className="size-1.5 rounded-full" style={{ backgroundColor: tag.colour }} />
          {tag.name}
          {!readOnly && (
            <button
              type="button"
              onClick={() => void toggle(tag)}
              disabled={busy === tag.id}
              aria-label={`Remove ${tag.name}`}
              className="ml-0.5 opacity-60 hover:opacity-100"
            >
              <svg className="size-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </span>
      ))}

      {/* Add button */}
      {!readOnly && allTags.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-xs text-gray-500 hover:border-[#0e4d3a] hover:text-[#0e4d3a] transition-colors"
          >
            <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add tag
          </button>

          {open && (
            <div className="absolute left-0 top-full mt-1 z-30 bg-white border rounded-lg shadow-lg min-w-[160px] max-h-56 overflow-y-auto py-1">
              {allTags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => void toggle(tag)}
                  disabled={busy === tag.id}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left hover:bg-gray-50 transition-colors ${isAssigned(tag.id) ? "font-semibold" : ""}`}
                >
                  <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: tag.colour }} />
                  <span style={{ color: tag.colour }}>{tag.name}</span>
                  {isAssigned(tag.id) && (
                    <svg className="ml-auto size-3 text-[#0e4d3a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
