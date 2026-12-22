"use client";

import { Button, Modal, toast } from "@/components/ui";

/**
 * LeadActivityLogModal — log a past activity on a lead or a contact.
 *
 * Fields: Type (tile selector), Title (optional), Notes (required).
 * No assignee, priority, or date — those belong on tasks (follow-ups).
 * "Other" type shows a free-text custom label field.
 *
 * Pass leadId/leadName or contactId/contactName.
 * Uses POST /leads/{id}/interactions/log or POST /contacts/{id}/interactions/log.
 */

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { ACTIVITY_TYPE_FALLBACK, logContactActivity, logLeadActivity, type InteractionOutcome } from "@/lib/api/interactions";
import { staticOptions, useEnumOptions } from "@/hooks/useEnumOptions";
import Spinner from "@/components/Spinner";
import type { RecordTarget } from "@/features/leads/recordTarget";

const FALLBACK_TYPES = staticOptions(ACTIVITY_TYPE_FALLBACK);
const OUTCOMES: { value: InteractionOutcome; label: string }[] = [
  { value: "done", label: "Done" },
  { value: "not_now", label: "Not now" },
  { value: "no_answer", label: "No answer" },
];

type Props = RecordTarget & {
  onSaved: () => void;
  onCancel: () => void;
};

export default function LeadActivityLogModal(props: Props) {
  const { onSaved, onCancel } = props;
  const recordName = props.contactId !== undefined ? props.contactName : props.leadName;
  const { token } = useAuth();
  // The fallback list shows immediately and stays if the settings endpoint is unavailable.
  const { options: activityTypes } = useEnumOptions("activity_type", FALLBACK_TYPES);
  const typesLoaded = true;
  const [outcome, setOutcome] = useState<InteractionOutcome | "">("");

  const [activityType, setActivityType] = useState("phone_call");
  const [customLabel, setCustomLabel] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function save() {
    if (!notes.trim()) { setError("Notes are required — write what happened."); return; }
    if (activityType === "other" && !customLabel.trim()) {
      setError("Please name this custom activity type.");
      return;
    }
    if (!token) { setError("Sign in again to continue."); return; }
    setIsSaving(true);
    setError("");
    try {
      const input = {
        activity_type: activityType,
        ...(activityType === "other" ? { custom_label: customLabel.trim() } : {}),
        title: title.trim() || undefined,
        notes: notes.trim(),
        ...(outcome ? { outcome } : {}),
      };
      if (props.contactId !== undefined) await logContactActivity(token, props.contactId, input);
      else await logLeadActivity(token, props.leadId, input);
      toast.success("Activity logged.");
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal open onClose={onCancel} busy={isSaving} size="md" title="Log Activity"
      description={<>Record an interaction with <span className="font-medium text-navy-700">{recordName}</span></>}
      footer={<><Button disabled={isSaving} onClick={onCancel}>Cancel</Button><Button variant="primary" loading={isSaving} onClick={() => void save()}>{isSaving ? "Saving…" : "Save Activity"}</Button></>}>
        <div className="space-y-4">
          {/* Activity type tiles */}
          <div>
            <span className="mb-2 block text-[13px] font-medium text-navy-700">Activity type</span>
            {!typesLoaded ? (
              <div className="flex items-center gap-1.5 py-1"><Spinner size="xs" /><span className="text-xs text-navy-400">Loading types…</span></div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {activityTypes.map((opt) => (
                  <button key={opt.value} type="button"
                    onClick={() => setActivityType(opt.value)}
                    className={`rounded-control border px-2 py-2 text-xs font-medium transition-colors ${
                      activityType === opt.value
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-navy-200 text-navy-600 hover:bg-navy-50"
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Custom label for "other" */}
          {activityType === "other" && (
            <div>
              <label className="mb-1 block text-[13px] font-medium text-navy-700">
                What type? <span className="text-danger-600">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Site measurement, Demo visit"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          {/* Title (optional) */}
          <div>
            <label className="mb-1 block text-[13px] font-medium text-navy-700">Title</label>
            <input
              type="text"
              placeholder="Short summary (optional)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Outcome (optional) */}
          <div>
            <span className="mb-1 block text-[13px] font-medium text-navy-700">Outcome</span>
            <div className="flex gap-2">
              {OUTCOMES.map((o) => (
                <button key={o.value} type="button" aria-pressed={outcome === o.value}
                  onClick={() => setOutcome(outcome === o.value ? "" : o.value)}
                  className={`flex-1 rounded-control border px-2 py-2 text-xs font-medium transition-colors ${
                    outcome === o.value ? "border-brand-600 bg-brand-50 text-brand-800" : "border-navy-200 text-navy-600 hover:bg-navy-50"
                  }`}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes (required) */}
          <div>
            <label className="mb-1 block text-[13px] font-medium text-navy-700">
              Notes <span className="text-danger-600">*</span>
            </label>
            <textarea
              rows={3}
              placeholder="What happened? Be specific."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`${inputCls} resize-none`}
            />
          </div>
        </div>


        {error && (
          <p className="mt-4 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{error}</p>
        )}


    </Modal>
  );
}

const inputCls =
  "w-full rounded-control border border-navy-200 px-3 py-2 text-sm text-navy-800 shadow-xs placeholder:text-navy-400 focus:border-brand-600 focus:outline-none focus:ring-[3px] focus:ring-brand-600/20";
