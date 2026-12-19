/**
 * WhatsApp inbox API — conversations (one chat per WhatsApp number), their messages, and sending.
 * A conversation may belong to a lead, to a contact, or to neither yet (a stranger who wrote to us).
 */

import { API_BASE_URL, ApiError, apiCall, errorFromResponse } from "@/lib/api/auth";

export type ConversationSummary = {
  id: number;
  /** Digits of the WhatsApp number, or the WhatsApp user id when the person hides their number. */
  wa_phone: string;
  name: string;
  profile_name: string | null;
  lead_id: number | null;
  contact_id: number | null;
  lead_status: string | null;
  /** The chat's own state: open, pending or closed (not the lead's status). */
  status: "open" | "pending" | "closed";
  unread_count: number;
  last_message_text: string | null;
  last_message_at: string | null;
  last_inbound_at: string | null;
  /** True while a free-text reply is allowed (24 hours after the customer's last message). */
  window_open: boolean;
  window_expires_at: string | null;
  owner_id: number | null;
  owner_name: string | null;
  updated_at: string;
};

export type ConversationPage = { items: ConversationSummary[]; total: number; page: number; page_size: number };

export type ChatMessage = {
  id: number;
  conversation_id: number | null;
  lead_id: number | null;
  /** "note" is a private note: only the team sees it. */
  direction: "in" | "out" | "note";
  wamid: string | null;
  content_type: string;
  body: string | null;
  template_name: string | null;
  media_mime: string | null;
  media_filename: string | null;
  has_media: boolean;
  media_url: string | null;
  sent_by: number | null;
  /** Name of the staff member who sent the reply or wrote the note. */
  sent_by_name?: string | null;
  status: string;
  is_read: boolean;
  /** Meta's reason when a message failed (for example "Business Account locked"). */
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  reply_to: { id: number; direction: "in" | "out"; text: string } | null;
  reactions: { emoji: string; direction: "in" | "out"; employee_id: number | null }[];
};

export const listInboxConversations = (token: string, search = "", page = 1): Promise<ConversationPage> => {
  const query = new URLSearchParams({ page: String(page) });
  if (search.trim()) query.set("search", search.trim());
  return apiCall<ConversationPage>(token, "GET", `/whatsapp/conversations?${query.toString()}`);
};

export const getInboxUnreadCount = (token: string): Promise<{ count: number }> =>
  apiCall<{ count: number }>(token, "GET", "/whatsapp/conversations/unread-count");

export const listConversationMessages = (
  token: string,
  conversationId: number,
): Promise<{ items: ChatMessage[]; has_more: boolean }> =>
  apiCall(token, "GET", `/whatsapp/conversations/${conversationId}/messages`);

export const sendConversationMessage = (
  token: string,
  conversationId: number,
  body: { message?: string; template_name?: string; template_params?: string[] },
): Promise<ChatMessage> => apiCall<ChatMessage>(token, "POST", `/whatsapp/conversations/${conversationId}/messages`, body);

export const addConversationNote = (token: string, conversationId: number, text: string): Promise<ChatMessage> =>
  apiCall<ChatMessage>(token, "POST", `/whatsapp/conversations/${conversationId}/notes`, { text });

export const markConversationRead = (token: string, conversationId: number): Promise<{ ok: boolean }> =>
  apiCall<{ ok: boolean }>(token, "POST", `/whatsapp/conversations/${conversationId}/read`);

export const setConversationStatus = (
  token: string,
  conversationId: number,
  status: ConversationSummary["status"],
): Promise<ConversationSummary> =>
  apiCall<ConversationSummary>(token, "PATCH", `/whatsapp/conversations/${conversationId}`, { status });

/** Admin/manager only. Gives the conversation's lead to an employee. */
export const assignConversation = (
  token: string,
  conversationId: number,
  employeeId: number,
): Promise<ConversationSummary> =>
  apiCall<ConversationSummary>(token, "POST", `/whatsapp/conversations/${conversationId}/assign`, { employee_id: employeeId });

/** Fired after the user reads a conversation so the sidebar badge refreshes at once. */
export const INBOX_UNREAD_EVENT = "ogera-wa-unread-change";

export type QuickReply = { id: number; title: string; shortcut: string; body: string };

/** Saved reply snippets. Staff type /shortcut (or press the bolt button) to put one in the reply box. */
export const listQuickReplies = (token: string): Promise<{ items: QuickReply[] }> =>
  apiCall<{ items: QuickReply[] }>(token, "GET", "/whatsapp/quick-replies");

export type QuickReplyInput = { title: string; shortcut: string; body: string };
export const createQuickReply = (token: string, input: QuickReplyInput): Promise<QuickReply> =>
  apiCall<QuickReply>(token, "POST", "/whatsapp/quick-replies", input);
export const updateQuickReply = (token: string, id: number, input: QuickReplyInput): Promise<QuickReply> =>
  apiCall<QuickReply>(token, "PATCH", `/whatsapp/quick-replies/${id}`, input);
export const deleteQuickReply = (token: string, id: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/whatsapp/quick-replies/${id}`);

/** The file of a photo, video, voice note or document. apiCall only reads JSON, so this one call reads the bytes. */
export async function fetchMessageMedia(token: string, conversationId: number, messageId: number): Promise<Blob> {
  const response = await fetch(`${API_BASE_URL}/whatsapp/conversations/${conversationId}/messages/${messageId}/media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Media is not available yet.");
  return response.blob();
}

/** What WhatsApp accepts from us, so a wrong file is stopped before the upload. Same limits as the server. */
export const FILE_RULES: { test: (mime: string) => boolean; maxMb: number; label: string }[] = [
  { test: (m) => m === "image/jpeg" || m === "image/png", maxMb: 5, label: "photo" },
  { test: (m) => m === "video/mp4" || m === "video/3gpp", maxMb: 16, label: "video" },
  { test: (m) => /^audio\/(aac|mp4|mpeg|amr|ogg)$/.test(m), maxMb: 16, label: "audio file" },
  { test: (m) => m === "application/pdf" || m === "text/plain" || /^application\/(msword|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\..+)$/.test(m), maxMb: 100, label: "document" },
];

/** Returns a message for a file WhatsApp would refuse, or null when it is fine. */
export function checkFile(file: File): string | null {
  const rule = FILE_RULES.find((r) => r.test(file.type));
  if (!rule) return "This file type cannot be sent on WhatsApp. Use a JPG or PNG photo, an MP4 video, or a PDF, Word, Excel or PowerPoint file.";
  if (file.size > rule.maxMb * 1024 * 1024) return `This ${rule.label} is too big. WhatsApp allows up to ${rule.maxMb} MB.`;
  return null;
}

/** Sends a photo, video or document. It goes as a form upload, which apiCall (JSON only) cannot do. */
export async function sendConversationFile(token: string, conversationId: number, file: File, caption: string): Promise<ChatMessage> {
  const form = new FormData();
  form.append("file", file);
  if (caption.trim()) form.append("caption", caption.trim());
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/whatsapp/conversations/${conversationId}/media`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new ApiError("network", "Could not reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw errorFromResponse(response.status, data);
  return data as ChatMessage;
}
