"use client";

/**
 * LeadStatusesTab (admin) — add, rename, reorder, hide and delete lead statuses.
 *
 * Rules mirrored from the backend:
 *   - `new` and `converted` are locked (no delete, no hide).
 *   - At most 20 active statuses.
 *   - Names are unique, ignoring case.
 *   - Names are at most 30 characters (the backend stores a slug of the name in a 30-character column).
 *   - Deleting a status that leads still use returns 409 (shown as the API's message).
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  LEAD_STATUS_NAME_MAX,
  MAX_ACTIVE_STATUSES,
  createLeadStatus,
  deleteLeadStatus,
  listLeadStatusRows,
  updateLeadStatus,
  type LeadStatusRow,
} from "@/features/leads/api/leadSettings";
import { Plus } from "lucide-react";
import { Button, ErrorState, Input, Skeleton, toast } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import SettingsColumns from "./SettingsColumns";
import StageList from "./StageList";
import { Toast, errorText } from "./ui";

export default function LeadStatusesTab() {
  const { token } = useAuth();
  const [rows, setRows] = useState<LeadStatusRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view lead statuses."); return; }
    setLoadError("");
    try { setRows(await listLeadStatusRows(token)); }
    catch (caught) { setLoadError(errorText(caught, "Lead statuses could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function run(action: (t: string) => Promise<unknown>, done: string) {
    if (!token) { setNotice({ text: "Sign in again before saving.", tone: "error" }); return; }
    setBusy(true); setNotice(null);
    try {
      await action(token);
      toast.success(done);
      await load();
      return true;
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not save. Please try again."), tone: "error" });
      return false;
    } finally { setBusy(false); }
  }

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!rows) return <Skeleton className="h-96 w-full" />;

  const activeCount = rows.filter((r) => r.is_active).length;
  const atLimit = activeCount >= MAX_ACTIVE_STATUSES;
  const trimmed = name.trim();
  const duplicate = rows.some((r) => r.name.toLowerCase() === trimmed.toLowerCase());
  const tooLong = trimmed.length > LEAD_STATUS_NAME_MAX;
  const nextOrder = rows.reduce((max, r) => Math.max(max, r.sort_order), 0) + 1;

  async function add() {
    if (!trimmed || duplicate || atLimit || tooLong) return;
    const ok = await run((t) => createLeadStatus(t, trimmed, nextOrder), `“${trimmed}” added.`);
    if (ok) setName("");
  }

  /** Saves the new order by renumbering the statuses that changed place. */
  async function reorder(ids: number[]) {
    const byId = new Map(rows!.map((r) => [r.id, r]));
    const next = [...ids, ...rows!.filter((r) => !r.is_active).map((r) => r.id)].map((id, i) => ({ ...byId.get(id)!, sort_order: i + 1 }));
    const changed = next.filter((r) => r.sort_order !== byId.get(r.id)!.sort_order);
    setRows(next);
    await run(async (t) => { for (const r of changed) await updateLeadStatus(t, r.id, { sort_order: r.sort_order }); }, "Order saved.");
  }

  /** Returns why the server refused, so the dialog can say so. */
  async function remove(id: number) {
    if (!token) return "Sign in again before deleting.";
    setBusy(true);
    try {
      await deleteLeadStatus(token, id);
      toast.success("Status deleted.");
      await load();
      return null;
    } catch (caught) {
      return errorText(caught, "Could not delete. Please try again.");
    } finally { setBusy(false); }
  }

  const error = tooLong
    ? `Status name must be ${LEAD_STATUS_NAME_MAX} characters or fewer. This one is ${trimmed.length}.`
    : duplicate && trimmed ? "A status with this name already exists." : undefined;

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      <SettingsColumns side={
        <>
          <RecordPanel title="Add a status">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void add(); }}>
              <Input label="New status name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LEAD_STATUS_NAME_MAX}
                placeholder="e.g. Site visit done" hint={`Up to ${LEAD_STATUS_NAME_MAX} characters`} error={error} />
              <Button type="submit" variant="primary" className="w-full" disabled={busy || !trimmed || duplicate || atLimit || tooLong} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add status</Button>
              {atLimit && <p className="text-[13px] text-warning-600">You have {MAX_ACTIVE_STATUSES} active statuses. Hide or delete one to add another.</p>}
            </form>
          </RecordPanel>
        </>
      }>
        <section aria-label="Lead statuses" className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
          <p className="border-b border-navy-100 px-4 py-3 text-[13px] text-navy-500">{activeCount} of {MAX_ACTIVE_STATUSES} in use. Drag to change the order. New and Converted are built in.</p>
          <StageList
            stages={rows.map((r) => ({ id: r.id, name: r.name, locked: r.locked, active: r.is_active }))}
            busy={busy} maxLength={LEAD_STATUS_NAME_MAX} canShow={!atLimit}
            onReorder={(ids) => void reorder(ids)}
            onRename={async (id, next) => Boolean(await run((t) => updateLeadStatus(t, id, { name: next }), "Status renamed."))}
            onToggle={(id, on) => void run((t) => updateLeadStatus(t, id, { is_active: on }), on ? "Status shown." : "Status hidden.")}
            onDelete={remove}
            empty="No statuses yet."
          />
        </section>
      </SettingsColumns>
    </div>
  );
}
