/**
 * Quotations API client. All endpoints are under /api/v1/quotations.
 * The tenant comes from the JWT; get_tenant_db on the server switches schemas.
 */

import { apiCall, API_BASE_URL } from "@/lib/api/auth";
import type {
  BulkConvertResponse,
  QuotationCreate,
  QuotationListResponse,
  QuotationReject,
  QuotationResponse,
  QuotationUpdate,
  QuoteStatus,
} from "../types";

export type QuotationListQuery = {
  status?: QuoteStatus;
  /** Only accepted quotes that have no sale yet (the "Ready to convert" list). */
  ready_to_convert?: boolean;
  contact_id?: number;
  created_by?: number;
  from?: string;
  to?: string;
  /** Created date order; the server default is "desc" (newest first). */
  order?: "asc" | "desc";
  /** Part of the contact name or phone. */
  search?: string;
  page?: number;
  limit?: number;
};

export function listQuotations(
  token: string,
  query: QuotationListQuery = {},
): Promise<QuotationListResponse> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return apiCall<QuotationListResponse>(token, "GET", `/quotations${qs ? `?${qs}` : ""}`);
}

/** GET /quotations/summary: headline figures, same visibility as the list. Money is a decimal string. */
export type QuotationSummaryResponse = {
  draft: number;
  sent: number;
  sent_value: string;
  sent_expiring_7d: number;
  accepted: number;
  to_convert: number;
  to_convert_value: string;
  rejected: number;
  expired: number;
};

export function getQuotationSummary(token: string): Promise<QuotationSummaryResponse> {
  return apiCall<QuotationSummaryResponse>(token, "GET", "/quotations/summary");
}

export function getQuotation(token: string, id: number): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "GET", `/quotations/${id}`);
}

export function createQuotation(
  token: string,
  body: QuotationCreate,
): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "POST", "/quotations", body);
}

export function updateQuotation(
  token: string,
  id: number,
  body: QuotationUpdate,
): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "PATCH", `/quotations/${id}`, body);
}

export function deleteQuotation(token: string, id: number): Promise<void> {
  return apiCall<void>(token, "DELETE", `/quotations/${id}`);
}

export function sendQuotation(token: string, id: number): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "POST", `/quotations/${id}/send`);
}

export function acceptQuotation(token: string, id: number): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "POST", `/quotations/${id}/accept`);
}

export function rejectQuotation(
  token: string,
  id: number,
  body: QuotationReject,
): Promise<QuotationResponse> {
  return apiCall<QuotationResponse>(token, "POST", `/quotations/${id}/reject`, body);
}

/**
 * POST /quotations/{id}/convert-to-sale. The server answers with the updated quotation (its
 * `sale_id` now set); an older server answered `{ sale_id, sale_no }`. Both are read here.
 */
export async function convertQuotationToSale(
  token: string,
  id: number,
): Promise<{ sale_id: number | null; sale_no: string | null }> {
  const body = await apiCall<{ sale_id?: number | null; sale_no?: string | null }>(
    token,
    "POST",
    `/quotations/${id}/convert-to-sale`,
  );
  return { sale_id: body?.sale_id ?? null, sale_no: body?.sale_no ?? null };
}

/** POST /quotations/convert-bulk: turn many accepted quotes into sales. Up to 200 per request. */
export function convertQuotationsBulk(token: string, quoteIds: number[]): Promise<BulkConvertResponse> {
  return apiCall<BulkConvertResponse>(token, "POST", "/quotations/convert-bulk", { quote_ids: quoteIds });
}

/** Returns a URL to the PDF proxy route that the browser can download from. */
export function quotationPdfUrl(id: number): string {
  return `/api/quotations/${id}/pdf`;
}

/** Fetches the PDF directly from the backend (used by the Next.js route handler). */
export async function fetchQuotationPdfFromBackend(
  token: string,
  id: number,
): Promise<ArrayBuffer> {
  const response = await fetch(`${API_BASE_URL}/quotations/${id}/pdf`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`PDF fetch failed: ${response.status}`);
  return response.arrayBuffer();
}
