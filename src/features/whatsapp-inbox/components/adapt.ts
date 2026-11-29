/** Our API rows → the shapes the wacrm components use (types.ts). */

import type { ApiConversation, ApiMessage } from "../api";
import type { Conversation, Message, MessageStatus } from "./types";

/** The API may send UTC times without a zone; without one a browser reads them as local time. */
export function utc(iso: string): string;
export function utc(iso: string | null): string | null;
export function utc(iso: string | null): string | null {
  if (!iso) return iso;
  return /(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`;
}

export function toConversation(row: ApiConversation): Conversation {
  return {
    id: String(row.id),
    contact: { name: row.name, phone: `+${row.wa_phone}` },
    status: row.status,
    unread_count: row.unread_count,
    last_message_text: row.last_message_text,
    last_message_at: utc(row.last_message_at),
    last_inbound_at: utc(row.last_inbound_at),
    assigned_agent_id: row.owner_id === null ? null : String(row.owner_id),
    owner_name: row.owner_name,
    lead_id: row.lead_id,
    contact_id: row.contact_id,
  };
}

export function toMessage(row: ApiMessage): Message {
  const inbound = row.direction === "in";
  // Inbound rows are 'received' or 'read' on our side; ticks only show on our own messages.
  const status: MessageStatus = inbound ? "delivered" : (row.status as MessageStatus);
  const failed = status === "failed";
  return {
    id: String(row.id),
    conversation_id: String(row.conversation_id),
    wamid: row.wamid,
    sender_type: inbound ? "customer" : "agent",
    content_type: row.content_type,
    content_text: row.body,
    template_name: row.template_name,
    media_url: row.media_url,
    media_filename: row.media_filename,
    status,
    created_at: utc(row.created_at),
    error_title: failed ? (row.error_message ?? (row.error_code ? `Error ${row.error_code}` : null)) : null,
    error_details: null,
    reply: row.reply_to
      ? { sender_type: row.reply_to.direction === "in" ? "customer" : "agent", preview: row.reply_to.text }
      : null,
    reactions: row.reactions.map((r) => ({ emoji: r.emoji, actor_type: r.direction === "in" ? "customer" : "agent" })),
  };
}

/** Newest first; threads with no message yet go last (the API's order). */
export function byNewest(a: Conversation, b: Conversation): number {
  const at = a.last_message_at ? Date.parse(a.last_message_at) : -Infinity;
  const bt = b.last_message_at ? Date.parse(b.last_message_at) : -Infinity;
  return bt - at || Number(b.id) - Number(a.id);
}
