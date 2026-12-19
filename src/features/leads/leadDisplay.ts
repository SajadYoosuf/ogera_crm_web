/**
 * Display helpers shared by the Leads list (table and phone cards).
 *
 * Dates use the browser's own locale (no hardcoded "en-IN"), so a tenant in
 * another country sees its own date order and digits.
 */

import type { LeadStatus } from "@/features/leads/api/leads";

/**
 * A new lead that has waited longer than these gets an urgency colour.
 * These are the product defaults. Per-tenant values would come from lead
 * settings; until that exists, change them here only.
 */
export const NEW_LEAD_WARN_HOURS = 24;
export const NEW_LEAD_CRITICAL_HOURS = 48;

/** The backend returns naive datetimes (no zone). Add 'Z' so JS reads them as UTC. */
export function parseApiDateTime(iso: string): Date {
  const utc = iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z";
  return new Date(utc);
}

/** "15 Nov" in the current year, "15 Nov 2025" otherwise. */
export function formatCreatedAt(iso: string): string {
  const d = parseApiDateTime(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** Full date and time for tooltips and the phone card. */
export function formatCreatedAtFull(iso: string): string {
  return parseApiDateTime(iso).toLocaleString(undefined);
}

/** Urgency colour for a new lead that is waiting too long. Other statuses stay muted. */
export function createdAtClass(iso: string, status: LeadStatus): string {
  if (status !== "new") return "text-navy-500";
  const ageHrs = (Date.now() - parseApiDateTime(iso).getTime()) / 3_600_000;
  if (ageHrs > NEW_LEAD_CRITICAL_HOURS) return "text-danger-600 font-medium";
  if (ageHrs > NEW_LEAD_WARN_HOURS) return "text-warning-600 font-medium";
  return "text-navy-500";
}

/** "Asha Menon", or "Lead #12" when the lead has no name. */
export function leadDisplayName(lead: { first_name: string | null; last_name: string | null }, fallbackId?: number): string {
  const full = `${lead.first_name ?? ""}${lead.last_name ? " " + lead.last_name : ""}`.trim();
  if (full) return full;
  return fallbackId !== undefined ? `Lead #${fallbackId}` : "—";
}
