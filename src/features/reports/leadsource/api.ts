/** Lead Source Report client. Calls GET /reports/lead-sources. */

import { apiCall } from "@/lib/api/auth";
import type { SourceFilters, SourceReportResponse } from "./types";

export function getSourceReport(token: string, filters: SourceFilters): Promise<SourceReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  return apiCall<SourceReportResponse>(token, "GET", `/reports/lead-sources?${params.toString()}`);
}
