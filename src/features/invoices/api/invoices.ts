/**
 * Invoices API client (routes/invoices.py). Every call goes through apiCall, so errors arrive as ApiError.
 * The server decides who sees which invoice and what may change; the UI only reads `actions`.
 */

import { apiCall } from "@/lib/api/auth";
import type { PaymentMethod } from "@/features/sales/types";
import type { InvoiceDetail, InvoiceFilterStatus, InvoiceListResponse } from "../types";

export type InvoiceListQuery = {
  status?: InvoiceFilterStatus;
  payment_status?: "unpaid" | "partial" | "paid";
  branch_id?: number;
  contact_id?: number;
  sale_id?: number;
  /** YYYY-MM-DD, inclusive, in IST. Matches the issue date. */
  from?: string;
  to?: string;
  q?: string;
  sort_dir?: "asc" | "desc";
  page?: number;
  limit?: number;
};

export function listInvoices(token: string, query: InvoiceListQuery = {}): Promise<InvoiceListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return apiCall<InvoiceListResponse>(token, "GET", `/invoices${qs ? `?${qs}` : ""}`);
}

export const getInvoice = (token: string, id: number) => apiCall<InvoiceDetail>(token, "GET", `/invoices/${id}`);

export type DraftBody = { due_date?: string | null; customer_gstin?: string | null; notes?: string | null };
export const createInvoiceDraft = (token: string, saleId: number, body: DraftBody = {}) =>
  apiCall<InvoiceDetail>(token, "POST", `/sales/${saleId}/invoices`, body);

export type InvoiceEdit = { due_date?: string | null; customer_gstin?: string | null; customer_address?: string | null; notes?: string | null };
export const updateInvoice = (token: string, id: number, body: InvoiceEdit) => apiCall<InvoiceDetail>(token, "PATCH", `/invoices/${id}`, body);

export const discardInvoice = (token: string, id: number) => apiCall<void>(token, "DELETE", `/invoices/${id}`);

export const issueInvoice = (token: string, id: number, body: { due_date?: string | null } = {}) =>
  apiCall<InvoiceDetail>(token, "POST", `/invoices/${id}/issue`, body);

export type InvoicePaymentBody = { amount: string; method: PaymentMethod; other_note?: string | null; reference?: string | null };
export const recordInvoicePayment = (token: string, id: number, body: InvoicePaymentBody) =>
  apiCall<InvoiceDetail>(token, "POST", `/invoices/${id}/payments`, body);

export const voidInvoice = (token: string, id: number, reason: string) => apiCall<InvoiceDetail>(token, "POST", `/invoices/${id}/void`, { reason });
