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
  Money,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SaleCreatePayload,
  SaleCreateResult,
  SaleDetail,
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

/** One product line of a contact, as the new-sale form prefills it (BE-24). Prices are decimal strings. */
export type SalePrefillItem = {
  product_id: number;
  product_name: string;
  product_is_active: boolean;
  quantity: string;
  notes: string | null;
  list_price: string;
  offer_price: string | null;
  unit_price: string;
};

export type SalePrefill = {
  contact_id: number;
  name: string;
  phone: string;
  items: SalePrefillItem[];
  has_won: boolean;
};

/** GET /contacts/{id}/sale-prefill — the contact's products at today's prices. Creates nothing. */
export function getSalePrefill(token: string, contactId: number): Promise<SalePrefill> {
  return apiCall<SalePrefill>(token, "GET", `/contacts/${contactId}/sale-prefill`);
}

/** Create a sale. One transaction on the server; a repeated idempotency_key returns the same sale. */
export function createSale(token: string, body: SaleCreatePayload): Promise<SaleCreateResult> {
  return apiCall<SaleCreateResult>(token, "POST", "/sales", body);
}

/** Restore a soft-deleted customer. Managers and admins only. */
export function restoreCustomer(token: string, contactId: number): Promise<{ id: number; name: string | null; phone: string }> {
  return apiCall<{ id: number; name: string | null; phone: string }>(token, "POST", `/sales/customers/${contactId}/restore`);
}

/** One sale in full: items, payments, balance, history and what the user may do. 404 when out of scope. */
export function getSale(token: string, saleId: number): Promise<SaleDetail> {
  return apiCall<SaleDetail>(token, "GET", `/sales/${saleId}`);
}

export type RecordPaymentBody = {
  amount: Money;
  method: PaymentMethod;
  other_note?: string | null;
  reference?: string | null;
};

/** Record money received. Returns the sale as it now stands, so the balance can be shown straight away. */
export function recordSalePayment(token: string, saleId: number, body: RecordPaymentBody): Promise<SaleDetail> {
  return apiCall<SaleDetail>(token, "POST", `/sales/${saleId}/payments`, body);
}

export type StatusChangeBody = {
  order_status: "confirmed" | "delivered" | "cancelled";
  /** Required for 'cancelled' (manager and admin only). */
  cancel_reason?: string | null;
};

/** Move the order status forward one step, or cancel (manager and admin, no payments). */
export function changeSaleStatus(token: string, saleId: number, body: StatusChangeBody): Promise<SaleDetail> {
  return apiCall<SaleDetail>(token, "PATCH", `/sales/${saleId}/status`, body);
}
