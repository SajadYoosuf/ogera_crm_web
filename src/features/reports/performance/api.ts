/** Employee Performance Report client. Calls GET /reports/employee-performance (admin and manager only on the server). */

import { apiCall } from "@/lib/api/auth";
import type { PerformanceFilters, PerformanceReportResponse } from "./types";

export function getPerformanceReport(token: string, filters: PerformanceFilters): Promise<PerformanceReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  return apiCall<PerformanceReportResponse>(token, "GET", `/reports/employee-performance?${params.toString()}`);
}
