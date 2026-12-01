/**
 * Sales API client. Calls GET /sales on the backend (routes/sales.py).
 *
 * Staff see only their own branch's sales that they created. Admin and manager see every branch.
 * The server enforces this; the UI does not filter. The branch filter is sent only by admin and
 * manager; the server ignores it for staff.
 */

import { apiCall } from "@/lib/api/auth";
import type {
  CustomerLookup,
  OrderStatus,
  PaymentStatus,
  SaleCreatePayload,
  SaleCreateResult,
  SaleListResponse,
  SaleSortField,
  SaleSource,
} from "../types";

export type SaleListQuery = {
  branch_id?: number;
  order_status?: OrderStatus;
  payment_status?: PaymentStatus;
  source?: SaleSource;
  /** YYYY-MM-DD, inclusive, in IST. */
  from?: string;
  /** YYYY-MM-DD, inclusive, in IST. */
  to?: string;
  q?: string;
  sort_by?: SaleSortField;
  sort_dir?: "asc" | "desc";
  page?: number;
  limit?: number;
};

export function listSales(token: string, query: SaleListQuery = {}): Promise<SaleListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return apiCall<SaleListResponse>(token, "GET", `/sales${qs ? `?${qs}` : ""}`);
}

/** What does this phone number belong to? Read-only. */
export function lookupCustomer(token: string, phone: string): Promise<CustomerLookup> {
  const params = new URLSearchParams({ phone });
  return apiCall<CustomerLookup>(token, "GET", `/sales/customer-lookup?${params.toString()}`);
}

/** Create a sale. One transaction on the server; a repeated idempotency_key returns the same sale. */
export function createSale(token: string, body: SaleCreatePayload): Promise<SaleCreateResult> {
  return apiCall<SaleCreateResult>(token, "POST", "/sales", body);
}

/** Restore a soft-deleted customer. Managers and admins only. */
export function restoreCustomer(token: string, contactId: number): Promise<{ id: number; name: string | null; phone: string }> {
  return apiCall<{ id: number; name: string | null; phone: string }>(token, "POST", `/sales/customers/${contactId}/restore`);
}
