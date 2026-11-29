/**
 * WhatsApp inbox API: conversations (one thread per WhatsApp number), their messages and actions.
 * `assignConversation` (lead-keyed) is still used by the lead panel.
 */

import { apiCall } from "@/lib/api/auth";

export type ApiConversation = {
  id: number;
  wa_phone: string;
  name: string;
  profile_name: string | null;
  lead_id: number | null;
  contact_id: number | null;
  lead_status: string | null;
  status: "open" | "pending" | "closed";
  unread_count: number;
  last_message_text: string | null;
  last_message_at: string | null;
  last_inbound_at: string | null;
  window_open: boolean;
  window_expires_at: string | null;
  owner_id: number | null;
  owner_name: string | null;
  updated_at: string | null;
};

export type ApiConversationPage = {
  items: ApiConversation[];
  total: number;
  page: number;
  page_size: number;
  /** Send back as `updatedSince` to get only what changed. */
  server_time: string;
};

export type ApiMessage = {
  id: number;
  conversation_id: number;
  lead_id: number | null;
  direction: "in" | "out";
  wamid: string | null;
  content_type: string;
  body: string | null;
  template_name: string | null;
  media_mime: string | null;
  media_filename: string | null;
  has_media: boolean;
  media_url: string | null;
  sent_by: number | null;
  status: string;
  is_read: boolean;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  reply_to: { id: number; direction: "in" | "out"; text: string } | null;
  reactions: { emoji: string; direction: "in" | "out"; employee_id: number | null }[];
};

export type ApiMessagePage = { items: ApiMessage[]; has_more: boolean };

/** The most conversations loaded into the list (the API's largest page). */
export const CONVERSATION_PAGE_SIZE = 100;
export const MESSAGE_PAGE_SIZE = 200;

export const listConversations = (token: string, updatedSince?: string): Promise<ApiConversationPage> => {
  const query = new URLSearchParams({ page_size: String(CONVERSATION_PAGE_SIZE) });
  if (updatedSince) query.set("updated_since", updatedSince);
  return apiCall<ApiConversationPage>(token, "GET", `/whatsapp/conversations?${query.toString()}`);
};

export const getConversation = (token: string, id: string): Promise<ApiConversation> =>
  apiCall<ApiConversation>(token, "GET", `/whatsapp/conversations/${id}`);

export const listMessages = (token: string, id: string, beforeId?: string): Promise<ApiMessagePage> => {
  const query = new URLSearchParams({ limit: String(MESSAGE_PAGE_SIZE) });
  if (beforeId) query.set("before_id", beforeId);
  return apiCall<ApiMessagePage>(token, "GET", `/whatsapp/conversations/${id}/messages?${query.toString()}`);
};

export const sendMessage = (
  token: string,
  id: string,
  body: { message?: string; template_name?: string; template_params?: string[]; reply_to_wamid?: string },
): Promise<ApiMessage> => apiCall<ApiMessage>(token, "POST", `/whatsapp/conversations/${id}/messages`, body);

export const sendReaction = (token: string, conversationId: string, wamid: string, emoji: string): Promise<{ ok: boolean }> =>
  apiCall<{ ok: boolean }>(token, "POST", `/whatsapp/conversations/${conversationId}/messages/${encodeURIComponent(wamid)}/react`, { emoji });

export const markRead = (token: string, id: string): Promise<{ ok: boolean }> =>
  apiCall<{ ok: boolean }>(token, "POST", `/whatsapp/conversations/${id}/read`);

export const setConversationStatus = (token: string, id: string, status: ApiConversation["status"]): Promise<ApiConversation> =>
  apiCall<ApiConversation>(token, "PATCH", `/whatsapp/conversations/${id}`, { status });

/** Admin/manager only. Reassigns the lead behind the conversation. */
export const assignThread = (token: string, id: string, employeeId: number): Promise<ApiConversation> =>
  apiCall<ApiConversation>(token, "POST", `/whatsapp/conversations/${id}/assign`, { employee_id: employeeId });

export const getInboxUnreadCount = (token: string): Promise<{ count: number }> =>
  apiCall<{ count: number }>(token, "GET", "/whatsapp/conversations/unread-count");

/** Admin/manager only. Used by the lead panel next to the thread. */
export const assignConversation = (token: string, leadId: number, employeeId: number): Promise<{ ok: boolean }> =>
  apiCall<{ ok: boolean }>(token, "POST", `/whatsapp-inbox/conversations/${leadId}/assign`, { employee_id: employeeId });

/** Fired after the user reads a conversation so the sidebar badge refreshes at once. */
export const INBOX_UNREAD_EVENT = "ogera-wa-unread-change";

export type ApiQuickReply = {
  id: number;
  title: string;
  shortcut: string;
  body: string;
  created_by: number | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ApiQuickReplyInput = {
  title: string;
  shortcut: string;
  body: string;
};

export const listQuickReplies = (token: string): Promise<{ items: ApiQuickReply[] }> =>
  apiCall<{ items: ApiQuickReply[] }>(token, "GET", "/whatsapp/quick-replies");

export const createQuickReply = (token: string, body: ApiQuickReplyInput): Promise<ApiQuickReply> =>
  apiCall<ApiQuickReply>(token, "POST", "/whatsapp/quick-replies", body);

export const updateQuickReply = (token: string, id: number, body: ApiQuickReplyInput): Promise<ApiQuickReply> =>
  apiCall<ApiQuickReply>(token, "PATCH", `/whatsapp/quick-replies/${id}`, body);

export const deleteQuickReply = (token: string, id: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/whatsapp/quick-replies/${id}`);
