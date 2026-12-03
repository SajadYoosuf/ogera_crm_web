"use client";

/**
 * ContactPipelineBar — the pipeline stage bar in the contact header.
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
import { useDialog } from "@/features/leads/hooks/useDialog";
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
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not load the pipeline.");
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

  return (
    <div className="space-y-2">
      <label className="flex max-w-sm flex-col gap-1">
        <span className="text-xs font-semibold text-[#3A3E4A]">Pipeline stage</span>
        <select
          aria-label="Pipeline stage"
          value={current?.stage_id != null ? String(current.stage_id) : ""}
          disabled={!canMove || busy || loading || stages.length === 0}
          onChange={(e) => {
            const stage = stages.find((item) => String(item.id) === e.target.value);
            if (stage) choose(stage);
          }}
          className="h-10 w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-sm font-medium text-[#1A1C21] outline-none transition-colors focus:border-[#0E7A4F] focus:ring-[3px] focus:ring-[rgba(14,122,79,0.12)] disabled:cursor-not-allowed disabled:bg-[#F7F7F9] disabled:text-[#8A8F9C]"
        >
          {loading && <option value="">Loading pipeline…</option>}
          {!loading && stages.length === 0 && <option value="">No pipeline stages for this contact type</option>}
          {!loading && stages.length > 0 && current?.stage_id == null && <option value="">Select a stage</option>}
          {stages.map((stage) => (
            <option key={stage.id} value={String(stage.id)}>{stage.label}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-[#6B7080]">
        {current ? `Current stage: ${current.stage_name}` : "No stage set yet."}
        {!canMove && " You can view the stage but not change it."}
      </p>
      {error && !reasonStage && <p role="alert" className="text-xs text-red-600">{error}</p>}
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
  const dialogRef = useDialog<HTMLDivElement>(onCancel);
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
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-[rgba(17,18,20,0.45)] p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="loss-reason-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-[0_24px_64px_rgba(16,24,40,0.28)] outline-none">
        <h3 id="loss-reason-title" className="text-base font-bold text-[#1A1C21]">Move to {stageLabel}</h3>
        <p className="mt-1 text-sm text-[#6B7080]">Tell us why, so the pipeline report can count it.</p>

        {reasons.length === 0 ? (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            No loss reasons are set up. Add them in Settings → Lists &amp; Options.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#3A3E4A]">Reason</span>
              <select aria-label="Loss reason" value={reason} onChange={(e) => setReason(e.target.value)}
                className="mt-1 h-10 w-full rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-sm text-[#1A1C21]">
                <option value="">Select a reason</option>
                {reasons.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#3A3E4A]">Notes (optional)</span>
              <textarea aria-label="Loss notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full resize-none rounded-[8px] border border-[#DEE1E5] px-3 py-2 text-sm text-[#1A1C21]" />
            </label>
          </div>
        )}

        {(formError || error) && <p role="alert" className="mt-3 text-xs text-red-600">{formError || error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy}
            className="h-9 rounded-[8px] border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5] disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={submit} disabled={busy || reasons.length === 0}
            className="h-9 rounded-[8px] bg-[#0E4D3A] px-4 text-sm font-semibold text-white hover:bg-[#0B3E2F] disabled:opacity-60">
            {busy ? "Saving…" : "Move contact"}
          </button>
        </div>
      </div>
    </div>
  );
}
