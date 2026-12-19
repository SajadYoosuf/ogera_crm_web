import { apiCall } from "@/lib/api/auth";

// ── Enum types ────────────────────────────────────────────────────────────────

export type TicketStatus = "open" | "in_progress" | "pending" | "resolved" | "closed";
export type TicketPriority = "low" | "medium" | "high" | "urgent";

// ── Core shapes ───────────────────────────────────────────────────────────────

export type Ticket = {
  id: number;
  ticket_number: string;
  subject: string;
  description: string | null;
  status: TicketStatus;
  priority: TicketPriority;
  category: string | null;
  contact_id: number | null;
  contact_name: string | null;
  contact_phone?: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  created_by: number | null;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  sla_breach: boolean;
};

export type TicketListItem = Ticket;

export type TicketListResponse = {
  items: TicketListItem[];
  total: number;
  skip: number;
  limit: number;
};

export type TicketComment = {
  id: number;
  ticket_id: number;
  author_id: number | null;
  author_name: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
};

export type TicketDetail = Ticket & {
  comments: TicketComment[];
};

export type TicketStatsResponse = {
  open: number;
  in_progress: number;
  pending: number;
  resolved?: number;
  closed?: number;
  overdue: number;
};

// ── Create / Update ───────────────────────────────────────────────────────────

export type TicketCreate = {
  subject: string;
  description?: string;
  priority?: TicketPriority;
  category?: string;
  contact_id?: number | null;
  assignee_id?: number | null;
};

export type TicketUpdate = Partial<{
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: string;
  assignee_id: number | null;
}>;

export type TicketCommentCreate = {
  body: string;
  is_internal?: boolean;
};

export type TicketAssignBody = {
  assignee_id: number | null;
};

// ── Server shape ──────────────────────────────────────────────────────────────

/**
 * What the backend actually sends (schemas/ticket.py TicketResponse). It names three fields differently
 * from the UI's Ticket type, so every response goes through toTicket(). Without it the assignee, the
 * SLA flag and "Raised by" are always empty.
 */
type TicketWire = Omit<Ticket, "assignee_id" | "created_by_name" | "sla_breach"> & {
  assigned_to?: number | null;
  assignee_id?: number | null;
  creator_name?: string | null;
  created_by_name?: string | null;
  sla_breached?: boolean;
  sla_breach?: boolean;
};

function toTicket(wire: TicketWire): Ticket {
  const { assigned_to, creator_name, sla_breached, ...rest } = wire;
  return {
    ...rest,
    assignee_id: wire.assignee_id ?? assigned_to ?? null,
    created_by_name: wire.created_by_name ?? creator_name ?? null,
    sla_breach: wire.sla_breach ?? sla_breached ?? false,
  };
}

// ── API calls ─────────────────────────────────────────────────────────────────

export function listTickets(
  token: string,
  params: {
    skip?: number;
    limit?: number;
    status?: TicketStatus | "";
    priority?: TicketPriority | "";
    assignee_id?: number | "";
    search?: string;
    date_from?: string;
    date_to?: string;
  } = {},
): Promise<TicketListResponse> {
  const q = new URLSearchParams({
    skip: String(params.skip ?? 0),
    limit: String(params.limit ?? 25),
  });
  if (params.status) q.set("status", params.status);
  if (params.priority) q.set("priority", params.priority);
  // The backend filters by `assigned_to`. Note: it has no `search` parameter yet, so search is sent but ignored.
  if (params.assignee_id) q.set("assigned_to", String(params.assignee_id));
  if (params.search) q.set("search", params.search);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  return apiCall<Omit<TicketListResponse, "items"> & { items: TicketWire[] }>(token, "GET", `/tickets?${q}`)
    .then((page) => ({ ...page, items: page.items.map(toTicket) }));
}

/** The detail route has no comments; they come from /comments, fetched alongside. */
export const getTicket = async (token: string, id: number): Promise<TicketDetail> => {
  const [ticket, comments] = await Promise.all([
    apiCall<TicketWire & { comments?: TicketComment[] }>(token, "GET", `/tickets/${id}`),
    listTicketComments(token, id).catch(() => null),
  ]);
  return { ...toTicket(ticket), comments: comments ?? ticket.comments ?? [] };
};

export const createTicket = (token: string, body: TicketCreate): Promise<Ticket> =>
  apiCall<TicketWire>(token, "POST", "/tickets", body).then(toTicket);

export const updateTicket = (token: string, id: number, body: TicketUpdate): Promise<Ticket> =>
  apiCall<TicketWire>(token, "PATCH", `/tickets/${id}`, body).then(toTicket);

export const assignTicket = (token: string, id: number, body: TicketAssignBody): Promise<Ticket> =>
  apiCall<TicketWire>(token, "POST", `/tickets/${id}/assign`, body).then(toTicket);

export function listTicketComments(token: string, ticketId: number): Promise<TicketComment[]> {
  return apiCall<TicketComment[]>(token, "GET", `/tickets/${ticketId}/comments`);
}

export const addTicketComment = (
  token: string,
  ticketId: number,
  body: TicketCommentCreate,
): Promise<TicketComment> =>
  apiCall<TicketComment>(token, "POST", `/tickets/${ticketId}/comments`, body);

export const getTicketStats = (token: string): Promise<TicketStatsResponse> =>
  apiCall<TicketStatsResponse>(token, "GET", "/tickets/stats");
