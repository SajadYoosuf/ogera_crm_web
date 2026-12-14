"use client";

/**
 * PipelineStagesTab (admin/manager) — manage pipeline columns for Consumer and Partner contacts.
 *
 * Rules:
 *   - new_lead, won, lost are locked — can be renamed but not deactivated or deleted.
 *   - The server never erases a stage (delete only hides it), so the page offers show and hide only.
 *   - Each pipeline has an independent column order.
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  listAllPipelineStages,
  createPipelineStage,
  updatePipelineStage,
  reorderPipelineStages,
  type PipelineStageAdmin,
  type PipelineContactType,
} from "@/features/settings/api/pipelineSettings";
import { Plus } from "lucide-react";
import { Button, ErrorState, Input, SegmentedControl, Skeleton, toast } from "@/components/ui";
import { RecordPanel } from "@/components/ui/Record";
import SettingsColumns from "./SettingsColumns";
import StageList from "./StageList";
import { Toast, errorText } from "./ui";

const PIPELINE_LABELS: Record<PipelineContactType, string> = { consumer: "Consumer deals", partner: "Partner deals", dealer: "Dealer deals" };

type StagePanelProps = {
  pipeline: PipelineContactType;
  stages: PipelineStageAdmin[];
  busy: boolean;
  onReload: () => Promise<void>;
  setNotice: (n: { text: string; tone: "ok" | "error" } | null) => void;
  setBusy: (b: boolean) => void;
  token: string;
};

function StagePanel({ pipeline, stages, busy, onReload, setNotice, setBusy, token }: StagePanelProps) {
  const [name, setName] = useState("");

  async function run<T>(action: () => Promise<T>, done: string): Promise<T | null> {
    setBusy(true); setNotice(null);
    try {
      const result = await action();
      toast.success(done);
      await onReload();
      return result;
    } catch (caught) {
      setNotice({ text: errorText(caught, "Could not save. Please try again."), tone: "error" });
      return null;
    } finally { setBusy(false); }
  }

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const ok = await run(() => createPipelineStage(token, trimmed, pipeline), `"${trimmed}" added.`);
    if (ok) setName("");
  }

  async function reorder(ids: number[]) {
    // Hidden stages keep their places after the shown ones.
    const hidden = stages.filter((s) => !s.is_active).map((s) => s.id);
    await run(() => reorderPipelineStages(token, pipeline, [...ids, ...hidden]), "Order saved.");
  }

  const trimmed = name.trim();
  const duplicate = stages.some((s) => s.name.toLowerCase() === trimmed.toLowerCase());
  const shown = stages.filter((s) => s.is_active);

  return (
    <SettingsColumns side={
      <>
        <RecordPanel title="Add a stage">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!duplicate) void add(); }}>
            <Input label={`New ${pipeline} stage name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
              placeholder="e.g. Negotiation" error={duplicate && trimmed ? "A stage with this name already exists." : undefined} />
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !trimmed || duplicate} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Add stage</Button>
          </form>
        </RecordPanel>
      </>
    }>
      <section aria-label={PIPELINE_LABELS[pipeline]} className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
        <p className="border-b border-navy-100 px-4 py-3 text-[13px] text-navy-500">{shown.length} columns on the board, left to right. Drag to change the order. Stages are never erased, so their history stays; hide the ones you no longer use.</p>
        <StageList
          stages={stages.map((s) => ({
            id: s.id, name: s.name, locked: s.locked, active: s.is_active,
            note: s.usage_count > 0 ? `${s.usage_count} contact${s.usage_count !== 1 ? "s" : ""}` : undefined,
          }))}
          busy={busy} maxLength={60}
          onReorder={(ids) => void reorder(ids)}
          onRename={async (id, next) => (await run(() => updatePipelineStage(token, id, { name: next }), "Stage renamed.")) !== null}
          onToggle={(id, on) => void run(() => updatePipelineStage(token, id, { is_active: on }), on ? "Stage shown." : "Stage hidden.")}
          empty="No stages yet."
        />
      </section>
    </SettingsColumns>
  );
}

export default function PipelineStagesTab() {
  const { token } = useAuth();
  const [stages, setStages] = useState<PipelineStageAdmin[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pipeline, setPipeline] = useState<PipelineContactType>("consumer");
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "error" } | null>(null);

  const load = useCallback(async () => {
    if (!token) { setLoadError("Sign in again to view deal stages."); return; }
    setLoadError("");
    try { setStages(await listAllPipelineStages(token)); }
    catch (caught) { setLoadError(errorText(caught, "Deal stages could not be loaded.")); }
  }, [token]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (loadError) return <ErrorState description={loadError} onRetry={() => void load()} />;
  if (!stages) return <Skeleton className="h-96 w-full" />;

  // Shown stages first, in board order.
  const current = stages
    .filter((s) => s.contact_type === pipeline)
    .sort((a, b) => (a.is_active === b.is_active ? a.order - b.order : a.is_active ? -1 : 1));

  return (
    <div className="space-y-4">
      {notice && <Toast message={notice.text} tone={notice.tone} />}
      <SegmentedControl label="Contact type" value={pipeline} onValueChange={(v) => { if (v) { setPipeline(v as PipelineContactType); setNotice(null); } }}
        options={(Object.keys(PIPELINE_LABELS) as PipelineContactType[]).map((key) => ({ value: key, label: PIPELINE_LABELS[key] }))} />
      <StagePanel key={pipeline} pipeline={pipeline} stages={current} busy={busy} onReload={load} setNotice={setNotice} setBusy={setBusy} token={token!} />
    </div>
  );
}
