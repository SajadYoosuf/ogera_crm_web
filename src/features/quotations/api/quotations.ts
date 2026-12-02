/**
 * Quotations API client. All endpoints are under /api/v1/quotations.
 * The tenant comes from the JWT; get_tenant_db on the server switches schemas.
 */

import { apiCall, API_BASE_URL } from "@/lib/api/auth";
import type {
  QuotationCreate,
  QuotationListResponse,
  QuotationReject,
  QuotationResponse,
  QuotationUpdate,
  QuoteStatus,
} from "../types";

export type QuotationListQuery = {
  status?: QuoteStatus;
  contact_id?: number;
  created_by?: number;
  from?: string;
  to?: string;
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

export function convertQuotationToSale(
  token: string,
  id: number,
): Promise<{ sale_id: number; sale_no: string }> {
  return apiCall<{ sale_id: number; sale_no: string }>(
    token,
    "POST",
    `/quotations/${id}/convert-to-sale`,
  );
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
