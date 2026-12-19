/**
 * Quotation module types. Mirrors quotations schema in the backend
 * (schemas/quotation.py, migrations/005_quotations.sql).
 *
 * Money fields come back as decimal strings; keep them as strings and format
 * with formatRupees() when displaying.
 */

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "rejected", "expired"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

/** Money as the API sends it: a decimal string with 2 places, e.g. "1299.00". */
export type Money = string;

export type QuotationItemResponse = {
  id: number;
  product_id: number | null;
  product_name: string;
  quantity: Money;
  unit_price: Money;
  discount: Money;
  line_total: Money;
  sort_order: number;
  /** GST (optional). null or absent = quoted without GST. Prices include it. */
  gst_rate?: string | null;
  hsn_code?: string | null;
  taxable_value?: Money | null;
  cgst?: Money | null;
  sgst?: Money | null;
};

/** Tax breakdown of a GST quote, computed by the server. */
export type QuotationGst = {
  gstin: string;
  rates: { rate: string; taxable_value: Money; cgst: Money; sgst: Money }[];
  taxable_total: Money;
  cgst_total: Money;
  sgst_total: Money;
};

export type QuotationListItem = {
  id: number;
  quote_no: string;
  contact_id: number;
  contact_name: string;
  lead_id: number | null;
  created_by: number;
  created_by_name: string;
  status: QuoteStatus;
  valid_until: string | null;
  notes: string | null;
  reject_reason: string | null;
  subtotal: Money;
  discount_total: Money;
  total_amount: Money;
  sent_at: string | null;
  accepted_at: string | null;
  rejected_at: string | null;
  created_at: string;
  sale_id: number | null;
};

export type QuotationResponse = QuotationListItem & {
  items: QuotationItemResponse[];
  /** null or absent for a quote without GST. */
  gst?: QuotationGst | null;
};

/** POST /quotations/convert-bulk: one outcome per quote. One failure never blocks the others. */
export type BulkConvertItem = { id: number; quote_no: string | null; ok: boolean; sale_id: number | null; error: string | null };
export type BulkConvertResponse = { converted: number; failed: number; results: BulkConvertItem[] };

export type QuotationListResponse = {
  items: QuotationListItem[];
  total: number;
  page: number;
  limit: number;
};

// ── Create / update payloads ──────────────────────────────────────────────────

export type QuotationItemCreate = {
  product_id?: number | null;
  product_name: string;
  quantity: string;
  unit_price: string;
  discount: string;
};

export type QuotationCreate = {
  contact_id: number;
  lead_id?: number | null;
  items: QuotationItemCreate[];
  notes?: string | null;
  valid_until?: string | null;
};

export type QuotationUpdate = {
  items?: QuotationItemCreate[];
  notes?: string | null;
  valid_until?: string | null;
};

export type QuotationReject = {
  reject_reason: string;
};
