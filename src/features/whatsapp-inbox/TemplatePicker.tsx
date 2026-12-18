"use client";

/**
 * TemplatePicker — modal to choose an approved WhatsApp template and fill its variables.
 * Step 1 lists APPROVED templates (search by name or body). Step 2 collects one value per
 * {{N}} body variable, shows a live preview, and sends via onSend.
 */

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { fillSamples, listTemplates, variableIndices, type WhatsAppTemplate } from "@/features/whatsapp/api/templates";

export default function TemplatePicker({
  open,
  onClose,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  onSend: (template: WhatsAppTemplate, values: string[]) => Promise<void>;
}) {
  const { token } = useAuth();
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<WhatsAppTemplate | null>(null);
  const [values, setValues] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open || !token) return;
    let cancelled = false;
    setLoading(true); setError("");
    listTemplates(token, { status: "APPROVED" })
      .then((res) => { if (!cancelled) setTemplates(res.items); })
      .catch((caught) => { if (!cancelled) setError(caught instanceof ApiError ? caught.message : "Could not load templates."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, token]);

  useEffect(() => {
    if (!open) { setSelected(null); setValues([]); setSearch(""); setError(""); }
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((t) => t.name.toLowerCase().includes(q) || t.body_text.toLowerCase().includes(q));
  }, [templates, search]);

  const variables = useMemo(() => (selected ? variableIndices(selected.body_text) : []), [selected]);
  const canSend = !!selected && !sending && variables.every((n) => (values[n - 1] ?? "").trim().length > 0);

  function pick(template: WhatsAppTemplate) {
    setSelected(template);
    setValues(new Array(variableIndices(template.body_text).length).fill(""));
    setError("");
  }

  async function send() {
    if (!selected || !canSend) return;
    setSending(true); setError("");
    try {
      await onSend(selected, values.map((v) => v.trim()));
      onClose();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Template not sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !sending) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Send a template" className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-[#EFEFF2] px-5 py-4">
          {selected && (
            <button type="button" onClick={() => { setSelected(null); setError(""); }} disabled={sending} className="rounded-md px-2 py-1 text-sm font-medium text-[#0E4D3A] hover:bg-[#F0F2F5] disabled:opacity-50">Back</button>
          )}
          <h2 className="min-w-0 flex-1 truncate text-base font-bold text-[#1A1C21]">{selected ? selected.name : "Send a template"}</h2>
          <button type="button" onClick={onClose} disabled={sending} aria-label="Close" className="rounded-md p-1 text-[#6B7080] hover:bg-[#F0F2F5] disabled:opacity-50">✕</button>
        </div>

        {!selected ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
            <input aria-label="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates"
              className="h-10 w-full rounded-xl border border-[#DEE1E5] bg-white px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]" />
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {loading && <p className="py-6 text-center text-sm text-[#6B7080]">Loading templates…</p>}
              {!loading && error && <p role="alert" className="py-6 text-center text-sm text-red-700">{error}</p>}
              {!loading && !error && templates.length === 0 && (
                <div className="rounded-xl border border-[#EFEFF2] p-6 text-center">
                  <p className="text-sm font-medium text-[#1A1C21]">No approved templates yet</p>
                  <p className="mt-1 text-xs text-[#6B7080]">Templates must be approved by Meta before they can be sent. Check Settings → WhatsApp Templates.</p>
                </div>
              )}
              {!loading && !error && templates.length > 0 && filtered.length === 0 && (
                <p className="py-6 text-center text-sm text-[#6B7080]">No templates match “{search}”.</p>
              )}
              {filtered.map((t) => (
                <button key={t.id} type="button" onClick={() => pick(t)}
                  className="w-full rounded-xl border border-[#EFEFF2] p-3 text-left transition-colors hover:border-[#0E4D3A]/40 hover:bg-[#F7F8FA]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[#1A1C21]">{t.name}</span>
                    <span className="rounded-full bg-[#F0F2F5] px-2 py-0.5 text-[10px] font-medium text-[#54656F]">{t.category}</span>
                    <span className="text-[10px] uppercase text-[#6B7080]">{t.language}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#6B7080]">{t.body_text}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
            <div className="rounded-xl bg-[#F7F8FA] p-4">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#6B7080]">Preview</p>
              <p className="whitespace-pre-wrap text-sm text-[#1A1C21]">{fillSamples(selected.body_text, values)}</p>
              {selected.footer_text && <p className="mt-2 text-xs italic text-[#6B7080]">{selected.footer_text}</p>}
            </div>
            {variables.map((n, i) => (
              <label key={n} className="block space-y-1">
                <span className="text-xs font-medium text-[#1A1C21]">Value for {`{{${n}}}`}</span>
                <input value={values[i] ?? ""} disabled={sending}
                  onChange={(e) => setValues((cur) => cur.map((v, idx) => (idx === i ? e.target.value : v)))}
                  placeholder={`Value for {{${n}}}`}
                  className="h-10 w-full rounded-xl border border-[#DEE1E5] bg-white px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]" />
              </label>
            ))}
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          </div>
        )}

        {selected && (
          <div className="flex justify-end gap-2 border-t border-[#EFEFF2] px-5 py-3">
            <button type="button" onClick={onClose} disabled={sending} className="h-9 rounded-full px-4 text-sm font-medium text-[#1A1C21] hover:bg-[#F0F2F5] disabled:opacity-50">Cancel</button>
            <button type="button" onClick={() => void send()} disabled={!canSend}
              className="h-9 rounded-full bg-[#0E7A4B] px-5 text-sm font-semibold text-white hover:bg-[#0B6A41] disabled:opacity-50">
              {sending ? "Sending…" : "Send template"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
