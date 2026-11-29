/**
 * The shapes wacrm's inbox components expect. `adapt.ts` builds them from our API
 * (GET /whatsapp/conversations), so the copied components stay close to wacrm's code.
 */

export type ConversationStatus = "open" | "pending" | "closed";

export type Contact = {
  name: string;
  phone: string;
  avatar_url?: string | null;
};

export type Conversation = {
  id: string;
  contact: Contact;
  status: ConversationStatus;
  unread_count: number;
  last_message_text: string | null;
  last_message_at: string | null;
  last_inbound_at: string | null;
  /** The employee who owns the lead (or contact) behind this number; null = nobody. */
  assigned_agent_id: string | null;
  owner_name: string | null;
  lead_id: number | null;
  contact_id: number | null;
};

export type MessageStatus = "sending" | "sent" | "delivered" | "read" | "failed";

export type MessageReaction = {
  emoji: string;
  actor_type: "customer" | "agent";
};

export type Message = {
  id: string;
  conversation_id: string;
  /** The Meta message id — required for reactions and reply-to. Null for messages saved before wamid tracking. */
  wamid: string | null;
  sender_type: "customer" | "agent";
  content_type: string;
  content_text: string | null;
  template_name: string | null;
  /** Public URL of the cached media file; null until Phase 5 caching completes. */
  media_url: string | null;
  /** Original filename from Meta (documents). */
  media_filename: string | null;
  status: MessageStatus;
  created_at: string;
  error_title: string | null;
  error_details: string | null;
  /** The quoted message, when this one is a reply. */
  reply: { sender_type: "customer" | "agent"; preview: string } | null;
  reactions: MessageReaction[];
};
