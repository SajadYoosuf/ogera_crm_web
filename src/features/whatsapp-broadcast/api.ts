/** WhatsApp broadcasts: one approved template sent to many people. Admin and manager only (the server checks). */

import { apiCall } from "@/lib/api/auth";

export type AudienceKind = "all_leads" | "leads_by_status" | "all_contacts" | "selected" | "numbers";
export type BroadcastStatus = "scheduled" | "sending" | "paused" | "done" | "failed" | "draft" | "cancelled";
export type PersonStatus = "queued" | "sent" | "delivered" | "read" | "failed";

export type Broadcast = {
  id: number;
  name: string;
  status: BroadcastStatus;
  template_id: number;
  template_name: string | null;
  /** The message with this broadcast's values filled in (per-person fields stay as {first_name}). */
  template_text: string | null;
  values: Record<string, string>;
  /** "all_leads", "leads_by_status:new" or "all_contacts". */
  audience: string | null;
  total_count: number;
  queued_count: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  /** When a "scheduled" broadcast starts sending by itself. */
  scheduled_at: string | null;
  created_by: number | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
};

export type BroadcastPerson = {
  id: number;
  wa_phone: string;
  lead_id: number | null;
  contact_id: number | null;
  name: string;
  status: PersonStatus;
  error_message: string | null;
  sent_at: string | null;
};

export type AudiencePreview = {
  count: number;
  skipped: { no_number: number; duplicate: number; opted_out: number };
  sample: string[];
};

export type BroadcastInput = {
  name: string;
  template_id: number;
  values: Record<string, string>;
  audience: AudienceKind;
  status?: string | null;
  /** Used when audience is "selected": the leads and contacts picked by hand. */
  lead_ids?: number[];
  contact_ids?: number[];
  /** Used when audience is "numbers": a list read from a file or pasted. */
  numbers?: { phone: string; name: string }[];
  /** Send later: an ISO time in the future. Leave out to send now. */
  scheduled_at?: string | null;
};

export const listBroadcasts = (token: string): Promise<{ items: Broadcast[]; total: number }> =>
  apiCall(token, "GET", "/whatsapp/broadcasts?page_size=50");

export const getBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall(token, "GET", `/whatsapp/broadcasts/${id}`);

export const listBroadcastPeople = (token: string, id: number): Promise<{ items: BroadcastPerson[] }> =>
  apiCall(token, "GET", `/whatsapp/broadcasts/${id}/recipients`);

export const previewAudience = (token: string, audience: Exclude<AudienceKind, "selected" | "numbers">, status?: string | null): Promise<AudiencePreview> => {
  const query = new URLSearchParams({ audience });
  if (audience === "leads_by_status" && status) query.set("status", status);
  return apiCall(token, "GET", `/whatsapp/broadcasts/audience?${query.toString()}`);
};

export const createBroadcast = (token: string, input: BroadcastInput): Promise<Broadcast> =>
  apiCall(token, "POST", "/whatsapp/broadcasts", input);

export const pauseBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall(token, "POST", `/whatsapp/broadcasts/${id}/pause`);

export const resumeBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall(token, "POST", `/whatsapp/broadcasts/${id}/resume`);

export const retryBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall(token, "POST", `/whatsapp/broadcasts/${id}/retry`);

export const cancelBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall(token, "POST", `/whatsapp/broadcasts/${id}/cancel`);

/** How the audience kinds read to a person. */
export function audienceLabel(audience: string | null, statusLabels: Record<string, string> = {}): string {
  if (!audience) return "—";
  if (audience === "all_leads") return "All leads";
  if (audience === "all_contacts") return "All contacts";
  if (audience === "selected") return "Chosen people";
  if (audience === "numbers") return "List of numbers";
  const [, status] = audience.split(":");
  return `Leads: ${statusLabels[status] ?? status?.replaceAll("_", " ") ?? ""}`;
}
