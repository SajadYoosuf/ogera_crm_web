"use client";

/**
 * TemplatesTab — Settings → WhatsApp Templates.
 *
 * List of the tenant's templates with their Meta status, a Sync button, and the editor.
 * Drafts stay local until "Send to Meta". After that Meta decides the status; it reaches the CRM
 * through Meta's webhook, or when someone presses "Sync from Meta".
 * Viewing needs `integrations` read; everything else needs `integrations` update.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { isLeadHead } from "@/lib/shared/roles";
import {
  createTemplate,
  deleteTemplate,
  listTemplates,
  setWelcomeTemplate,
  submitTemplate,
  syncTemplates,
  updateTemplate,
  type TemplateStatus,
  type WhatsAppTemplate,
  type WhatsAppTemplateInput,
} from "@/features/whatsapp/api/templates";
import TemplateEditor from "./TemplateEditor";
import { ErrorBlock, Spinner, Toast, errorText } from "./ui";
import { waAccent, waInput, waPrimary, waSecondary } from "./waControls";

const STATUS_STYLE: Record<TemplateStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-gray-100 text-gray-600 border-gray-200" },
  PENDING: { label: "In review", className: "bg-amber-50 text-amber-800 border-amber-200" },
  APPROVED: { label: "Approved", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  REJECTED: { label: "Rejected", className: "bg-rose-50 text-rose-700 border-rose-200" },
  PAUSED: { label: "Paused", className: "bg-orange-50 text-orange-800 border-orange-200" },
  DISABLED: { label: "Disabled", className: "bg-rose-50 text-rose-700 border-rose-200" },
  IN_APPEAL: { label: "In appeal", className: "bg-amber-50 text-amber-800 border-amber-200" },
  PENDING_DELETION: { label: "Being deleted", className: "bg-gray-100 text-gray-600 border-gray-200" },
};

const FILTERS: { key: string; label: string }[] = [
  { key: "", label: "All" },
  { key: "DRAFT", label: "Drafts" },
  { key: "PENDING", label: "In review" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
];

const QUALITY_DOT: Record<string, string> = { GREEN: "bg-emerald-500", YELLOW: "bg-amber-400", RED: "bg-rose-500" };

export default function TemplatesTab() {
  const { token, user } = useAuth();
  const canEdit = isLeadHead(user);

  const [items, setItems] = useState<WhatsAppTemplate[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<WhatsAppTemplate | "new" | null>(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view templates."); return; }
    setLoadError("");
    try { setItems((await listTemplates(token)).items); }
    catch (caught) { setLoadError(errorText(caught, "Templates could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (items ?? []).filter((t) => (!filter || t.status === filter) && (!needle || t.name.includes(needle)));
  }, [items, filter, search]);

  async function save(input: WhatsAppTemplateInput, thenSubmit: boolean) {
    if (!token || !editing) return;
    setBusy(true); setFormError(""); setNotice(null);
    try {
      const saved = editing === "new" ? await createTemplate(token, input) : await updateTemplate(token, editing.id, input);
      if (thenSubmit) await submitTemplate(token, saved.id);
      setEditing(null);
      // A template already at Meta is re-reviewed by the backend on every save.
      const atMeta = editing !== "new" && !editing.can_submit;
      const text = thenSubmit ? "Sent to Meta for review." : atMeta ? "Saved and sent to Meta for a new review." : "Draft saved.";
      setNotice({ text, tone: "ok" });
      await load();
    } catch (caught) {
      setFormError(errorText(caught, "The template could not be saved."));
      // a draft that saved but failed to send is already in the list
      if (thenSubmit) await load();
    } finally { setBusy(false); }
  }

  async function act(id: number, run: (t: string) => Promise<unknown>, done: string, fallback: string) {
    if (!token) return;
    setBusy(true); setNotice(null);
    try { await run(token); setNotice({ text: done, tone: "ok" }); await load(); }
    catch (caught) { setNotice({ text: errorText(caught, fallback), tone: "error" }); }
    finally { setBusy(false); setConfirmId(null); }
  }

  async function sync() {
    if (!token) return;
    setBusy(true); setNotice(null);
    try {
      const r = await syncTemplates(token);
      setNotice({ text: `Synced ${r.fetched} template${r.fetched === 1 ? "" : "s"} from Meta (${r.created} new, ${r.updated} updated).`, tone: "ok" });
      await load();
    } catch (caught) { setNotice({ text: errorText(caught, "Sync failed."), tone: "error" }); }
    finally { setBusy(false); }
  }

  if (loadError) return <ErrorBlock message={loadError} onRetry={() => void load()} />;
  if (!items) return <Spinner />;

  if (editing) {
    return (
      <TemplateEditor
        key={editing === "new" ? "new" : editing.id}
        template={editing === "new" ? null : editing}
        token={token ?? ""}
        busy={busy}
        error={formError}
        onSave={(input, thenSubmit) => void save(input, thenSubmit)}
        onCancel={() => { setEditing(null); setFormError(""); }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      {!canEdit && <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">You can view templates but not change them.</p>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative sm:w-56">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8F9C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
          <input aria-label="Search templates" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name"
            className={`${waInput} pl-9`} />
        </div>
        <select
          aria-label="Filter by status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-11 md:h-10 w-[70px] cursor-pointer rounded-[8px] border border-[#D5D7DE] bg-white px-3 pr-8 text-base md:text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
        >
          {FILTERS.map((f) => (
            <option key={f.key} value={f.key}>{f.label}</option>
          ))}
        </select>
        {canEdit && (
          <div className="ml-auto flex gap-2">
            <button type="button" className={waSecondary} disabled={busy} onClick={() => void sync()}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.3" />
              </svg>
              {busy ? "Working…" : "Sync from Meta"}
            </button>
            <button type="button" className={waPrimary} disabled={busy} onClick={() => { setFormError(""); setEditing("new"); }}>
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New template
            </button>
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#DEE1E5] bg-white px-4 py-10 text-center text-sm text-gray-500">
          {items.length === 0 ? "No templates yet. Create one, or sync the ones already in your Meta account." : "No templates match."}
        </p>
      ) : (
        <ul className="divide-y divide-[#F0F0F3] rounded-[14px] border border-[#E5E7EA] bg-white">
          {visible.map((t) => {
            const style = STATUS_STYLE[t.status] ?? STATUS_STYLE.PENDING;
            return (
              <li key={t.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#1A1C21]">
                      <span className="truncate">{t.name}</span>
                      {t.quality_score && <span title={`Quality: ${t.quality_score}`} className={`h-2 w-2 rounded-full ${QUALITY_DOT[t.quality_score] ?? "bg-gray-300"}`} />}
                    </p>
                    <p className="text-xs text-[#6B7080]">{t.language} · {t.category.charAt(0) + t.category.slice(1).toLowerCase()}{t.body_variable_count > 0 ? ` · ${t.body_variable_count} variable${t.body_variable_count === 1 ? "" : "s"}` : ""}</p>
                  </div>
                  <span data-testid={`tpl-status-${t.id}`} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${style.className}`}>{style.label}</span>
                  {t.is_welcome && <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">Welcome ✓</span>}
                  {canEdit && (
                    confirmId === t.id ? (
                      <span className="flex items-center gap-2 text-xs">
                        <span className="text-red-700">{t.meta_template_id ? "Delete here and on Meta?" : "Delete this draft?"}</span>
                        <button type="button" disabled={busy} onClick={() => void act(t.id, (tk) => deleteTemplate(tk, t.id), "Template deleted.", "The template could not be deleted.")} className="inline-flex min-h-11 items-center rounded-md bg-red-600 px-3 font-semibold text-white md:min-h-8 md:px-2.5">Delete</button>
                        <button type="button" onClick={() => setConfirmId(null)} className="inline-flex min-h-11 items-center rounded-md border border-gray-300 px-3 md:min-h-8 md:px-2.5">Cancel</button>
                      </span>
                    ) : (
                      <span className="flex items-center gap-3 text-xs font-semibold">
                        {t.can_submit && <button type="button" disabled={busy} className={`${waAccent} text-xs`} onClick={() => void act(t.id, (tk) => submitTemplate(tk, t.id), "Sent to Meta for review.", "The template could not be sent to Meta.")}>Send to Meta</button>}
                        {t.status === "APPROVED" && (
                          t.is_welcome
                            ? <button type="button" disabled={busy} className="inline-flex min-h-11 items-center text-emerald-700 hover:underline md:min-h-8" onClick={() => void act(t.id, (tk) => setWelcomeTemplate(tk, t.id, false), "Welcome template cleared.", "Could not update welcome template.")}>Remove welcome</button>
                            : <button type="button" disabled={busy} className="inline-flex min-h-11 items-center text-[#0E4D3A] hover:underline md:min-h-8" onClick={() => void act(t.id, (tk) => setWelcomeTemplate(tk, t.id, true), "Welcome template set.", "Could not set welcome template.")}>Set as welcome</button>
                        )}
                        {t.can_edit && <button type="button" className="inline-flex min-h-11 items-center text-[#0E4D3A] hover:underline md:min-h-8" aria-label={`Edit ${t.name}`} onClick={() => { setFormError(""); setEditing(t); }}>Edit</button>}
                        <button type="button" className="inline-flex min-h-11 items-center text-red-700 hover:underline md:min-h-8" aria-label={`Delete ${t.name}`} onClick={() => setConfirmId(t.id)}>Delete</button>
                      </span>
                    )
                  )}
                </div>
                {t.rejection_reason && t.status === "REJECTED" && <p className="text-xs text-rose-700">Meta&apos;s reason: {t.rejection_reason}</p>}
                {t.status === "REJECTED" && t.can_edit && !t.can_submit && canEdit && <p className="text-xs text-[#6B7080]">Edit the template to address the issue, then submit it again for review.</p>}
                {t.submission_error && <p className="text-xs text-rose-700">Last error from Meta: {t.submission_error}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
