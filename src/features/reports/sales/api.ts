/** Sales Report client. Calls GET /reports/sales; the server decides which deals the caller may see. */

import { apiCall } from "@/lib/api/auth";
import type { SalesReportFilters, SalesReportResponse } from "./types";

export function getSalesReport(
  token: string,
  filters: SalesReportFilters,
  paging: { skip?: number; limit?: number } = {},
): Promise<SalesReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  if (filters.status) params.set("status", filters.status);
  params.set("skip", String(paging.skip ?? 0));
  params.set("limit", String(paging.limit ?? 25));
  return apiCall<SalesReportResponse>(token, "GET", `/reports/sales?${params.toString()}`);
}
