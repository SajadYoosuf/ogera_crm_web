"use client";

/**
 * LeadActionMenu — kebab (⋮) dropdown for each lead row.
 *
 * Actions:
 *   Edit        — opens the lead detail modal
 *   Activity Log — opens the activity log form for this lead
 *   Follow-up   — opens the follow-up scheduler for this lead
 *   Convert     — opens the 2-step convert modal (not for converted or lost leads)
 *   Delete      — inline confirmation (no window.confirm)
 *
 * The menu itself lives in components/RowActionMenu, shared with the contacts list.
 *
 * Props:
 *   lead         — the lead row
 *   onEdit       — called when "Edit" is chosen
 *   onActivityLog — called when "Activity Log" is chosen
 *   onFollowup   — called when "Follow-up" is chosen
 *   onConvert    — called when "Convert" is chosen
 *   onDelete     — called when delete is confirmed; receives lead id
 */

import RowActionMenu from "@/components/RowActionMenu";
import { canConvertLead, type LeadListItem } from "@/features/leads/api/leads";
import { leadDisplayName } from "@/features/leads/leadDisplay";

type Props = {
  lead: LeadListItem;
  onEdit: () => void;
  onActivityLog: () => void;
  onFollowup: () => void;
  onConvert: () => void;
  /** Admin/manager only. Opens the owner list; shown on phones, where the card has no assign dropdown. */
  onAssign?: () => void;
  /** Omit for staff: only admin/manager may delete, so no Delete item is shown. */
  onDelete?: (leadId: number) => Promise<void>;
};

export default function LeadActionMenu({ lead, onEdit, onActivityLog, onFollowup, onConvert, onAssign, onDelete }: Props) {
  return (
    <RowActionMenu
      label="Lead actions"
      deleteQuestion="Delete this lead?"
      deleteDescription={`${leadDisplayName(lead, lead.id)} will be removed from your lists.`}
      deleteConfirmLabel="Delete lead"
      onEdit={onEdit}
      onActivityLog={onActivityLog}
      onFollowup={onFollowup}
      onConvert={canConvertLead(lead) ? onConvert : undefined}
      onAssign={onAssign}
      onDelete={onDelete ? () => onDelete(lead.id) : undefined}
    />
  );
}
