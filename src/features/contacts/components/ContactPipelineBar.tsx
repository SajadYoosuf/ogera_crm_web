"use client";

/**
 * ContactPipelineBar — the deal stage track on the dark band of the contact drawer. Each stage is a step;
 * choosing one moves the contact there.
 *
 *   Stages   — GET /pipeline/stages?contact_type=… (the board columns for this contact's type)
 *   Current  — GET /contacts/{id}/stage (404 means no stage yet)
 *   Move     — POST /contacts/{id}/stage. Lost and Inactive open a reason form first; the backend
 *              requires a loss reason for them. Moving needs contacts.u, the same rule as the backend.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { useEnumOptions } from "@/hooks/useEnumOptions";
import { Button, Modal, RecordTrack, Textarea, type TrackStep } from "@/components/ui";
import SelectField from "@/components/SelectField";
import {
  getContactStage,
  listPipelineStages,
  setContactStage,
  type ContactStageInfo,
  type PipelineStageItem,
} from "@/features/contacts/api/contacts";
import type { Contact } from "@/features/contacts/utils";
import SalePromptModal from "./SalePromptModal";
import QuotationStagePrompt from "./QuotationStagePrompt";

/** Stages the backend locks behind a loss reason (routes/contacts.py: _LOCKED_TERMINAL). */
export const REASON_SLUGS = new Set(["lost", "inactive", "inactive_dealer"]);

export type LossDetails = { loss_reason: string; loss_notes?: string };

export default function ContactPipelineBar({ contact, canMove, onMoved }: {
  contact: Contact;
  canMove: boolean;
  /** Called after a stage change so the parent can refresh the timeline. */
  onMoved: () => void;
}) {
  const { token } = useAuth();
  const [stages, setStages] = useState<PipelineStageItem[]>([]);
  const [current, setCurrent] = useState<ContactStageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  // FE-34: set when a move lands on Won; the modal offers to create the sale.
  const [salePrompt, setSalePrompt] = useState(false);
  // US-A1-02: set when a move lands on the quotation stage; the modal offers to draft a quote.
  const [quotationPrompt, setQuotationPrompt] = useState(false);
  const router = useRouter();
  const [error, setError] = useState("");
  const [reasonStage, setReasonStage] = useState<PipelineStageItem | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    // The stage list is cached (listPipelineStages), so only the contact's own stage is fetched here.
    Promise.all([listPipelineStages(token, contact.kind), getContactStage(token, contact.id)])
      .then(([list, stage]) => {
        if (cancelled) return;
        setStages(list);
        setCurrent(stage);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load the deal stages.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token, contact.id, contact.kind]);

  async function move(stage: PipelineStageItem, details?: LossDetails) {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const result = await setContactStage(token, contact.id, stage.id, details);
      setReasonStage(null);
      // The move succeeded, so show the new stage without another GET /contacts/{id}/stage.
      setCurrent({
        stage_id: stage.id,
        stage_slug: stage.slug,
        stage_name: stage.label,
        contact_type: contact.kind,
        changed_at: null,
      });
      // FE-34: a move to Won offers to create the sale.
      if (result.sale_prompt) setSalePrompt(true);
      // US-A1-02: a move to quotation stage offers to create a quote.
      if (result.quotation_prompt) setQuotationPrompt(true);
      onMoved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not move the contact. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function choose(stage: PipelineStageItem) {
    if (!canMove || busy || current?.stage_id === stage.id) return;
    if (REASON_SLUGS.has(stage.slug)) {
      setError("");
      setReasonStage(stage);
      return;
    }
    void move(stage);
  }

  // Lost and Inactive are exits, shown after a gap; the rest are the road, in board order.
  const ordered = [...stages].sort((x, y) => x.order_index - y.order_index);
  const road = ordered.filter((stage) => !REASON_SLUGS.has(stage.slug));
  const exits = ordered.filter((stage) => REASON_SLUGS.has(stage.slug));
  const currentIndex = road.findIndex((stage) => stage.id === current?.stage_id);
  const canChoose = canMove && !busy && !loading;
  const steps: TrackStep[] = road.map((stage, index) => ({
    key: String(stage.id),
    label: stage.label,
    state: index === currentIndex ? "current" : currentIndex >= 0 && index < currentIndex ? "done" : "todo",
    onSelect: canChoose ? () => choose(stage) : undefined,
  }));
  const closed: TrackStep[] = exits.map((stage) => ({
    key: String(stage.id),
    label: stage.label,
    state: stage.id === current?.stage_id ? "lost" : "todo",
    onSelect: canChoose ? () => choose(stage) : undefined,
  }));

  return (
    <div className="space-y-2">
      {loading ? (
        <p className="text-xs text-white/60">Loading deal stages…</p>
      ) : stages.length === 0 ? (
        <p className="text-xs text-white/60">No deal stages are set up for this contact type.</p>
      ) : (
        <RecordTrack label="Deal stage" steps={steps} closed={closed} disabled={!canChoose} />
      )}
      {!loading && (
        <p className="text-xs text-white/55">
          {busy ? "Moving…" : !current ? "No stage yet. Choose one to start." : canMove ? "Choose a stage to move this contact." : "You can see the stage but not change it."}
        </p>
      )}
      {error && !reasonStage && <p role="alert" className="inline-block rounded-md bg-danger-600/90 px-2 py-1 text-xs text-white">{error}</p>}
      {reasonStage && (
        <LossReasonDialog
          stageLabel={reasonStage.label}
          busy={busy}
          error={error}
          onCancel={() => { setReasonStage(null); setError(""); }}
          onSubmit={(details) => void move(reasonStage, details)}
        />
      )}

      {salePrompt && (
        <SalePromptModal
          contactName={contact.name}
          onCreate={() => router.push(`/dashboard/sales/new?contactId=${contact.id}&source=pipeline`)}
          onLater={() => setSalePrompt(false)}
        />
      )}

      {quotationPrompt && (
        <QuotationStagePrompt
          contactName={contact.name}
          onCreate={() => {
            setQuotationPrompt(false);
            router.push(`/dashboard/contacts/${contact.id}/quotations/new`);
          }}
          onLater={() => setQuotationPrompt(false)}
        />
      )}
    </div>
  );
}

/** Asks for the loss reason (and optional notes) before moving to a Lost or Inactive stage. */
export function LossReasonDialog({ stageLabel, busy, error, onSubmit, onCancel }: {
  stageLabel: string;
  busy: boolean;
  error: string;
  onSubmit: (details: LossDetails) => void;
  onCancel: () => void;
}) {
  const { options: reasons } = useEnumOptions("loss_reason");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  function submit() {
    if (!reason) {
      setFormError("Choose a reason.");
      return;
    }
    setFormError("");
    onSubmit({ loss_reason: reason, ...(notes.trim() ? { loss_notes: notes.trim() } : {}) });
  }

  return (
    <Modal open onClose={onCancel} busy={busy} size="sm" title={`Move to ${stageLabel}`} description="Tell us why, so the deals report can count it."
      footer={<><Button disabled={busy} onClick={onCancel}>Cancel</Button><Button variant="primary" loading={busy} disabled={reasons.length === 0} onClick={submit}>{busy ? "Saving…" : "Move contact"}</Button></>}>
      {reasons.length === 0 ? (
        <p className="rounded-control bg-warning-50 px-3 py-2.5 text-sm text-warning-600">No loss reasons are set up. Add them in Settings → Lists &amp; Options.</p>
      ) : (
        <div className="space-y-4">
          <SelectField label="Reason" value={reason} onChange={setReason} placeholder="Select a reason" options={reasons.map((r) => ({ value: r.value, label: r.label }))} />
          <Textarea label="Notes (optional)" aria-label="Loss notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      )}
      {(formError || error) && <p role="alert" className="mt-3 text-[13px] text-danger-600">{formError || error}</p>}
    </Modal>
  );
}
