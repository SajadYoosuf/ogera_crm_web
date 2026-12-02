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
  if (params.assignee_id) q.set("assignee_id", String(params.assignee_id));
  if (params.search) q.set("search", params.search);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  return apiCall<TicketListResponse>(token, "GET", `/tickets?${q}`);
}

export const getTicket = async (token: string, id: number): Promise<TicketDetail> => {
  const ticket = await apiCall<TicketDetail>(token, "GET", `/tickets/${id}`);
  return { ...ticket, comments: ticket.comments ?? [] };
};

export const createTicket = (token: string, body: TicketCreate): Promise<Ticket> =>
  apiCall<Ticket>(token, "POST", "/tickets", body);

export const updateTicket = (token: string, id: number, body: TicketUpdate): Promise<Ticket> =>
  apiCall<Ticket>(token, "PATCH", `/tickets/${id}`, body);

export const assignTicket = (token: string, id: number, body: TicketAssignBody): Promise<Ticket> =>
  apiCall<Ticket>(token, "POST", `/tickets/${id}/assign`, body);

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
