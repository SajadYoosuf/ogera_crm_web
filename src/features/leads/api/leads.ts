/**
 * Leads API — types and fetch functions for the Leads feature.
 *
 * USAGE:
 *   Always pass the JWT token from useAuth().token as the first argument.
 *   Every function throws ApiError on failure — catch it at the call site.
 */

import { apiCall } from "@/lib/api/auth";

// ── Enum types ───────────────────────────────────────────────────────────────

/**
 * A lead's status slug. Valid values come from GET /leads/statuses (the
 * lead_statuses table) plus "converted" — the terminal value POST
 * /leads/{id}/convert sets. Kept as `string` (not a hardcoded union) because
 * the backend is the single source of truth for which slugs exist.
 */
export type LeadStatus = string;

/**
 * True once a lead has become a Contact. The backend locks a converted lead's
 * status, so the UI must not offer status changes or a second Convert.
 * contact_id is checked too, in case an older row has a contact link but a
 * different status value.
 */
export function isLeadConverted(lead: { status: LeadStatus; contact_id?: number | null }): boolean {
  return lead.status === "converted" || lead.contact_id != null;
}

/**
 * Statuses a lead cannot be converted from. `lost_lead` is a seeded slug (see
 * tenant_provisioning.py), but tenants can rename or add statuses, so this list
 * lives in one place and should become a backend flag (is_terminal) rather
 * than growing here.
 */
export const NOT_CONVERTIBLE_STATUSES: readonly LeadStatus[] = ["lost_lead"];

/** True when the Convert action should be offered for this lead. */
export function canConvertLead(lead: { status: LeadStatus; contact_id?: number | null }): boolean {
  return !isLeadConverted(lead) && !NOT_CONVERTIBLE_STATUSES.includes(lead.status);
}

/** One row from GET /leads/statuses — populates the status dropdown. */
export type LeadStatusOption = {
  value: LeadStatus;
  label: string;
};

/** A row from lead_sources (id + name + slug). */
export type LeadSourceItem = {
  id: number;
  name: string;
  slug: string;
  is_active: number;
};

// ── Core lead shape ─────────────────────────────────────────────────────────

/** A single lead as returned by GET /leads/{id}. */
export type Lead = {
  id: number;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  phone_key: string | null;
  email: string | null;
  source_id: number | null;
  source_name: string | null;
  status: LeadStatus;
  notes: string | null;
  address: string | null;
  tags: string[] | null;
  raw_payload: Record<string, unknown> | null;
  whatsapp_sent: boolean;
  whatsapp_sent_at: string | null;
  converted_at: string | null;
  contact_id: number | null;
  assigned_to: number | null;
  assigned_name: string | null;
  created_by: number | null;
  created_by_name: string | null;
  branch_id: number | null;
  branch_name: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** Slim row returned by GET /leads (the list endpoint). */
export type LeadListItem = {
  id: number;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  source_id: number | null;
  source_name: string | null;
  status: LeadStatus;
  tags: string[] | null;
  whatsapp_sent: boolean;
  assigned_to: number | null;
  assigned_name: string | null;
  created_by: number | null;
  created_by_name: string | null;
  branch_id: number | null;
  branch_name: string | null;
  created_at: string;
  updated_at: string;
};

/** Paginated list response. */
export type LeadListResponse = {
  items: LeadListItem[];
  total: number;
  skip: number;
  limit: number;
};

// ── Create / Update shapes ───────────────────────────────────────────────────

export type LeadCreate = {
  first_name: string;
  last_name?: string;
  /** Required — send the full number with country code, e.g. "+919876543210". */
  phone: string;
  source_id?: number;
  notes?: string;
  address?: string;
  tags?: string[];
  /** Omit to default to the creating employee's own branch; send a different id to pick another. */
  branch_id?: number | null;
  /** Admin/manager only. Omit to let the server auto-assign. */
  assigned_to?: number;
};

export type LeadUpdate = Partial<{
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  status: LeadStatus;
  source_id: number;
  branch_id: number | null;
  notes: string;
  address: string;
  tags: string[];
  /** null unassigns the lead. The backend accepts it (schemas/lead.py: `int | None`). */
  assigned_to: number | null;
}>;

// ── Response shapes for special actions ─────────────────────────────────────

export type ConvertLeadResponse = {
  lead_id: number;
  contact_id: number;
  created: boolean;
};

export type LeadStatsResponse = {
  by_status: Record<LeadStatus, number>;
  by_source: Record<string, number>;
  total: number;
  /** source_name → count of unassigned leads for that source */
  unassigned_by_source: Record<string, number>;
};

// ── Bulk-assign shapes ────────────────────────────────────────────────────────

/** One assignment rule: assign `count` unassigned leads from `source_id` to employee `assigned_to`. */
export type BulkAssignRule = {
  source_id: number | null;
  assigned_to: number;
  count: number;
};

export type BulkAssignRequest = {
  assignments: BulkAssignRule[];
};

export type BulkAssignResponse = {
  assigned: number;
};

// ── Employee slim type (for assignee dropdowns) ───────────────────────────────

export type EmployeeOption = {
  id: number;
  name: string;
  /** Number of currently assigned (open) leads — provided by the UI for Bulk Assign display. */
  assigned_count?: number;
};

// ── API key management ───────────────────────────────────────────────────────

export type TenantApiKey = {
  id: number;
  label: string;
  is_active: boolean;
  created_at: string;
  /** False for keys created before copying was enabled — their raw value was never stored. */
  can_reveal: boolean;
};

export type TenantApiKeyRevealed = { id: number; raw_key: string };

export type TenantApiKeyCreated = TenantApiKey & {
  /** Raw key — shown once at creation. Store it immediately. */
  raw_key: string;
};

// ── Lead CRUD ────────────────────────────────────────────────────────────────

/** GET /leads — paginated list with optional filters. */
export function listLeads(
  token: string,
  params: {
    skip?: number;
    limit?: number;
    status?: LeadStatus;
    source_id?: number;
    assigned_to?: number;
    /** The employee who added the lead. */
    created_by?: number;
    search?: string;
    /** Matches the backend's GET /leads query params exactly — date_from/date_to. */
    date_from?: string;
    date_to?: string;
  } = {},
): Promise<LeadListResponse> {
  const q = new URLSearchParams({ skip: String(params.skip ?? 0), limit: String(params.limit ?? 20) });
  if (params.status) q.set("status", params.status);
  if (params.source_id != null) q.set("source_id", String(params.source_id));
  if (params.assigned_to != null) q.set("assigned_to", String(params.assigned_to));
  if (params.created_by != null) q.set("created_by", String(params.created_by));
  if (params.search) q.set("search", params.search);
  if (params.date_from) q.set("date_from", params.date_from);
  if (params.date_to) q.set("date_to", params.date_to);
  return apiCall<LeadListResponse>(token, "GET", `/leads?${q}`);
}

/** GET /leads/stats — counts by status and source. */
export const getLeadStats = (token: string): Promise<LeadStatsResponse> =>
  apiCall<LeadStatsResponse>(token, "GET", "/leads/stats");

/** GET /leads/statuses — active lead_statuses rows, in dropdown order. */
export const listLeadStatuses = (token: string): Promise<LeadStatusOption[]> =>
  apiCall<LeadStatusOption[]>(token, "GET", "/leads/statuses");

/** GET /leads/{id} — single lead detail. */
export const getLead = (token: string, leadId: number): Promise<Lead> =>
  apiCall<Lead>(token, "GET", `/leads/${leadId}`);

/** POST /leads — create a lead manually. */
export function createLead(token: string, body: LeadCreate, allowDuplicate = false): Promise<Lead> {
  const q = allowDuplicate ? "?allow_duplicate=true" : "";
  return apiCall<Lead>(token, "POST", `/leads${q}`, body);
}

/** PUT /leads/{id} — partial update. */
export const updateLead = (token: string, leadId: number, body: LeadUpdate): Promise<Lead> =>
  apiCall<Lead>(token, "PUT", `/leads/${leadId}`, body);

/** DELETE /leads/{id} — soft-delete. Returns nothing (204). */
export const deleteLead = (token: string, leadId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/leads/${leadId}`);

/** Same filters as GET /leads. The backend refuses an empty set, so pass at least one. */
export type BulkDeleteLeadsFilters = {
  status?: string;
  source_id?: number;
  assigned_to?: number;
  created_by?: number;
  date_from?: string;
  date_to?: string;
  search?: string;
};

/** POST /leads/bulk-delete — soft-deletes every lead matching the filters (admin/manager). */
export const bulkDeleteLeads = (token: string, filters: BulkDeleteLeadsFilters): Promise<{ deleted: number }> =>
  apiCall<{ deleted: number }>(token, "POST", "/leads/bulk-delete", filters);

export type ConvertLeadBody = {
  contact_type: "consumer" | "partner";
  name?: string;
  phone?: string;
  address?: string;
  district?: string;
};

/** POST /leads/{id}/convert — convert lead to a Contact (consumer or partner). */
export const convertLead = (token: string, leadId: number, body: ConvertLeadBody = { contact_type: "consumer" }): Promise<ConvertLeadResponse> =>
  apiCall<ConvertLeadResponse>(token, "POST", `/leads/${leadId}/convert`, body);

// ── Timeline ─────────────────────────────────────────────────────────────────

/** One entry in the lead's history timeline. */
export type LeadTimelineItem = {
  id: number;
  action: string;
  /** Human-readable sentence, e.g. "Status changed from new to contacted" */
  label: string;
  /** Extra line for assignments, e.g. "Assigned to Raj Sales" or "Unassigned". Null for other events. */
  detail: string | null;
  actor_name: string | null;
  old_value: string | null;
  new_value: string | null;
  created_at: string; // ISO datetime
};

/** GET /leads/{id}/timeline — full history of a lead, newest first. */
export const getLeadTimeline = (token: string, leadId: number): Promise<LeadTimelineItem[]> =>
  apiCall<LeadTimelineItem[]>(token, "GET", `/leads/${leadId}/timeline`);

/** POST /leads/{id}/send-whatsapp — manually trigger the WhatsApp welcome template. */
export const sendLeadWhatsApp = (token: string, leadId: number): Promise<{ queued: boolean }> =>
  apiCall<{ queued: boolean }>(token, "POST", `/leads/${leadId}/send-whatsapp`);

// ── Tenant API key management ─────────────────────────────────────────────────

/** GET /api-keys — list all inbound API keys for the current tenant. */
export const listApiKeys = (token: string): Promise<TenantApiKey[]> =>
  apiCall<TenantApiKey[]>(token, "GET", "/api-keys");

/** POST /api-keys — generate a new key. Raw key is shown ONCE in the response. */
export const createApiKey = (token: string, label: string): Promise<TenantApiKeyCreated> =>
  apiCall<TenantApiKeyCreated>(token, "POST", "/api-keys", { label });

/** GET /api-keys/{id}/reveal — the raw key, for copying from Settings. */
export const revealApiKey = (token: string, keyId: number): Promise<TenantApiKeyRevealed> =>
  apiCall<TenantApiKeyRevealed>(token, "GET", `/api-keys/${keyId}/reveal`);

/** DELETE /api-keys/{id} — revoke (deactivate) a key. */
export const revokeApiKey = (token: string, keyId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/api-keys/${keyId}`);

// ── Bulk assign ───────────────────────────────────────────────────────────────

/** POST /leads/bulk-assign — assign batches of unassigned leads by source to employees. */
export const bulkAssignLeads = (token: string, assignments: BulkAssignRule[]): Promise<BulkAssignResponse> =>
  apiCall<BulkAssignResponse>(token, "POST", "/leads/bulk-assign", { assignments });

/** GET /leads/summary — counts for the Leads summary strip, with the list's visibility. */
export type LeadSummary = {
  new: number;
  new_stale: number;
  contacted: number;
  qualified: number;
  lost: number;
  converted_month: number;
  created_month: number;
  unassigned: number;
  total: number;
};

export const getLeadSummary = (token: string): Promise<LeadSummary> => apiCall<LeadSummary>(token, "GET", "/leads/summary");
