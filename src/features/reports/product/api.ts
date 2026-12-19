/** Product Report client. Calls GET /reports/products. */

import { apiCall } from "@/lib/api/auth";
import type { ProductFilters, ProductReportResponse } from "./types";

export function getProductReport(token: string, filters: ProductFilters): Promise<ProductReportResponse> {
  const params = new URLSearchParams();
  if (filters.from) params.set("date_from", filters.from);
  if (filters.to) params.set("date_to", filters.to);
  if (filters.employee != null) params.set("assigned_to", String(filters.employee));
  return apiCall<ProductReportResponse>(token, "GET", `/reports/products?${params.toString()}`);
}
