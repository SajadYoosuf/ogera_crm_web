/**
 * WhatsApp Broadcasts API — create, list, detail, resume, cancel.
 * MIT attribution: broadcast logic ported from wacrm (© 2026 Arnas Donauskas).
 */
import { apiCall } from "@/lib/api/auth";

export type BroadcastStatus = "draft" | "sending" | "paused" | "done" | "failed";
export type AudienceType = "all_leads" | "all_contacts" | "by_tag";
export type RecipientStatus = "queued" | "sent" | "delivered" | "read" | "failed";

export const AUDIENCE_LABELS: Record<AudienceType, string> = {
  all_leads: "All leads with a phone number",
  all_contacts: "All contacts with a phone number",
  by_tag: "By tag",
};

export type Broadcast = {
  id: number;
  name: string;
  template_id: number;
  template_name: string | null;
  template_language: string | null;
  params: Record<string, string> | null;
  audience_type: AudienceType | null;
  status: BroadcastStatus;
  total_count: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
  created_by: number | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
};

export type BroadcastListResponse = { items: Broadcast[]; total: number };

export type BroadcastRecipient = {
  id: number;
  wa_phone: string;
  lead_id: number | null;
  contact_id: number | null;
  status: RecipientStatus;
  wamid: string | null;
  error_message: string | null;
  sent_at: string | null;
};

export type BroadcastRecipientsResponse = {
  items: BroadcastRecipient[];
  total: number;
  broadcast_id: number;
};

export type BroadcastCreateInput = {
  name: string;
  template_id: number;
  params?: Record<string, string> | null;
  audience_type: AudienceType;
  tag_id?: number | null;
};

export const listBroadcasts = (token: string, page = 1, pageSize = 20): Promise<BroadcastListResponse> =>
  apiCall<BroadcastListResponse>(token, "GET", `/whatsapp/broadcasts?page=${page}&page_size=${pageSize}`);

export const getBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall<Broadcast>(token, "GET", `/whatsapp/broadcasts/${id}`);

export const getBroadcastRecipients = (
  token: string,
  id: number,
  page = 1,
  pageSize = 50,
): Promise<BroadcastRecipientsResponse> =>
  apiCall<BroadcastRecipientsResponse>(token, "GET", `/whatsapp/broadcasts/${id}/recipients?page=${page}&page_size=${pageSize}`);

export const createBroadcast = (token: string, input: BroadcastCreateInput): Promise<Broadcast> =>
  apiCall<Broadcast>(token, "POST", "/whatsapp/broadcasts", input, 60_000);

export const resumeBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall<Broadcast>(token, "POST", `/whatsapp/broadcasts/${id}/resume`);

export const cancelBroadcast = (token: string, id: number): Promise<Broadcast> =>
  apiCall<Broadcast>(token, "POST", `/whatsapp/broadcasts/${id}/cancel`);
