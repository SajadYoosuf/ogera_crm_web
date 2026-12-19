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
import { Button, EmptyState, Modal, Skeleton, StatusPill, UiIcon } from "@/components/ui";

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

  const title = selected ? selected.name : "Send a template";

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={sending}
      title={title}
      description={selected ? undefined : "Only templates approved by Meta can be sent."}
      footer={selected ? (
        <>
          <Button onClick={() => { setSelected(null); setError(""); }} disabled={sending}>Back</Button>
          <Button variant="primary" onClick={() => void send()} disabled={!canSend} loading={sending}>
            {sending ? "Sending…" : "Send template"}
          </Button>
        </>
      ) : undefined}
    >
      {!selected ? (
        <div className="flex min-h-0 flex-col gap-3">
          <div className="relative">
            <UiIcon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-500" />
            <input aria-label="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates" className="crm-input pl-9" />
          </div>
          <div className="space-y-2">
            {loading && (
              <div aria-label="Loading templates" className="space-y-2">
                <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
              </div>
            )}
            {!loading && error && <p role="alert" className="py-6 text-center text-sm text-danger-600">{error}</p>}
            {!loading && !error && templates.length === 0 && (
              <EmptyState icon="bag" title="No approved templates yet" description="Templates must be approved by Meta before they can be sent. Check Settings → WhatsApp Templates." className="py-8" />
            )}
            {!loading && !error && templates.length > 0 && filtered.length === 0 && (
              <p className="py-6 text-center text-sm text-navy-500">No templates match “{search}”.</p>
            )}
            {filtered.map((t) => (
              <button key={t.id} type="button" onClick={() => pick(t)}
                className="w-full rounded-xl border border-navy-200 bg-white p-3 text-left transition-colors hover:border-brand-600/50 hover:bg-brand-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold text-navy-900">{t.name}</span>
                  <StatusPill tone="neutral" size="sm" dot={false}>{t.category}</StatusPill>
                  <span className="text-[11px] uppercase text-navy-500">{t.language}</span>
                </span>
                <span className="mt-1 line-clamp-2 block text-[13px] text-navy-500">{t.body_text}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-brand-600/15 bg-brand-50 p-4">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-navy-500">Preview</p>
            <p className="whitespace-pre-wrap text-sm text-navy-900">{fillSamples(selected.body_text, values)}</p>
            {selected.footer_text && <p className="mt-2 text-xs italic text-navy-500">{selected.footer_text}</p>}
          </div>
          {variables.map((n, i) => (
            <label key={n} className="block space-y-1">
              <span className="crm-field-label">Value for {`{{${n}}}`}</span>
              <input value={values[i] ?? ""} disabled={sending}
                onChange={(e) => setValues((cur) => cur.map((v, idx) => (idx === i ? e.target.value : v)))}
                placeholder={`Value for {{${n}}}`}
                className="crm-input" />
            </label>
          ))}
          {error && <p role="alert" className="text-xs text-danger-600">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
