/**
 * LeadStatusPill — a small colour-coded badge showing a lead's current status,
 * plus the shared colour map other lead-status UI (the table's inline
 * dropdown, LeadStatusSelect) reuses so every status always looks the same
 * wherever it appears.
 *
 * Statuses themselves come from the lead_statuses table (GET /leads/statuses) —
 * this file only owns the COLOUR, since the backend doesn't have an opinion on
 * that. Any slug not in the map below (e.g. a brand new one just added in the
 * DB) falls back to a neutral grey instead of crashing.
 */

import type { LeadStatus } from "@/features/leads/api/leads";

/** Badge background + text classes, keyed by status slug. Uses the shared status tones (see StatusPill):
 *  new and future contact = info, work in progress = warning, qualified = success, junk = danger, converted = brand. */
export const STATUS_BADGE_COLOR: Record<string, string> = {
  new:                "bg-info-50 text-info-600",
  attempt_to_contact: "bg-warning-50 text-warning-600",
  contact_in_future:  "bg-info-50 text-info-600",
  contacted:          "bg-warning-50 text-warning-600",
  pre_qualified:      "bg-success-50 text-success-600",
  not_qualified:      "bg-navy-100 text-navy-600",
  not_contacted:      "bg-warning-50 text-warning-600",
  junk_lead:          "bg-danger-50 text-danger-600",
  lost_lead:          "bg-navy-100 text-navy-600",
  converted:          "bg-brand-50 text-brand-700",
};

/** small solid dot colour, keyed by status slug — used in the status dropdown list */
export const STATUS_DOT_COLOR: Record<string, string> = {
  new:                "bg-info-600",
  attempt_to_contact: "bg-warning-600",
  contact_in_future:  "bg-info-600",
  contacted:          "bg-warning-600",
  pre_qualified:      "bg-success-600",
  not_qualified:      "bg-navy-400",
  not_contacted:      "bg-warning-600",
  junk_lead:          "bg-danger-600",
  lost_lead:          "bg-navy-400",
  converted:          "bg-brand-600",
};

export const STATUS_FALLBACK_BADGE = "bg-navy-100 text-navy-600";
export const STATUS_FALLBACK_DOT = "bg-navy-400";

export function statusBadgeClass(status: LeadStatus): string {
  return STATUS_BADGE_COLOR[status] ?? STATUS_FALLBACK_BADGE;
}

export function statusDotClass(status: LeadStatus): string {
  return STATUS_DOT_COLOR[status] ?? STATUS_FALLBACK_DOT;
}

export default function LeadStatusPill({ status, label }: { status: LeadStatus; label: string }) {
  return (
    <span className={`inline-flex items-center h-6 rounded-md px-2 text-xs font-medium ${statusBadgeClass(status)}`}>
      {label}
    </span>
  );
}
