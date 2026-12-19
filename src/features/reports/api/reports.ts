/**
 * Reports API client. Calls GET /reports/leads (routes/reports.py).
 * The server decides which leads the caller may see; the UI does not filter.
 */

import { apiCall } from "@/lib/api/auth";
import type { LeadReportFilters, LeadReportResponse } from "../types";

/** The server caps one page at 500 rows. */
export const REPORT_MAX_PAGE = 500;

export function getLeadReport(
  token: string,
  filters: LeadReportFilters,
  paging: { skip?: number; limit?: number } = {},
): Promise<LeadReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  if (filters.status) params.set("status", filters.status);
  params.set("skip", String(paging.skip ?? 0));
  params.set("limit", String(paging.limit ?? 25));
  return apiCall<LeadReportResponse>(token, "GET", `/reports/leads?${params.toString()}`);
}
