/** Revenue Report client. Calls GET /reports/revenue; the server decides which sales the caller may see. */

import { apiCall } from "@/lib/api/auth";
import type { RevenueReportFilters, RevenueReportResponse } from "./types";

export function getRevenueReport(
  token: string,
  filters: RevenueReportFilters,
  paging: { skip?: number; limit?: number } = {},
): Promise<RevenueReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  if (filters.status) params.set("status", filters.status);
  params.set("skip", String(paging.skip ?? 0));
  params.set("limit", String(paging.limit ?? 25));
  return apiCall<RevenueReportResponse>(token, "GET", `/reports/revenue?${params.toString()}`);
}
