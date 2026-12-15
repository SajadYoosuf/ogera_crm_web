/**
 * Invoice types. Mirrors schemas/invoice.py in the backend (routes/invoices.py).
 *
 * Money is a decimal string with 2 places and stays a string here. Payment status is never stored: the server
 * derives it from the sale's payments. An issued invoice is frozen on the server, so the UI only reads `actions`
 * to know what is allowed.
 */

import type { Money, PaymentStatus, SaleDetailHistory, SaleDetailPayment } from "@/features/sales/types";

export const INVOICE_STATUSES = ["draft", "issued", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
/** What the list can be filtered by: a stored status, or "overdue" (issued, unpaid and past its due date). */
export const INVOICE_FILTER_STATUSES = ["draft", "issued", "overdue", "void"] as const;
export type InvoiceFilterStatus = (typeof INVOICE_FILTER_STATUSES)[number];
export type InvoiceDocumentType = "invoice" | "tax_invoice";

export const INVOICE_PAGE_SIZES = [10, 20, 50, 100] as const;

export type InvoiceCustomer = { id: number; name: string | null; phone: string | null; address: string | null };
export type InvoiceSaleRef = { id: number; sale_no: string; order_status: string };

export type InvoiceCompany = {
  name: string;
  logo_url: string | null;
  signature_url: string | null;
  address: string | null;
  pan: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
};

export type InvoiceItem = {
  id: number;
  product_name: string;
  hsn_code: string | null;
  quantity: string;
  unit_price: Money;
  discount: Money;
  line_total: Money;
  gst_rate: string | null;
  taxable_value: Money;
  cgst: Money;
  sgst: Money;
  igst: Money;
};

export type InvoiceGst = {
  rates: Array<{ rate: string; taxable_value: Money; cgst: Money; sgst: Money }>;
  taxable_total: Money;
  cgst_total: Money;
  sgst_total: Money;
  supply: string;
};

/** What the signed-in user may do right now. The server enforces the same rules on every call. */
export type InvoiceActions = {
  can_edit: boolean;
  can_issue: boolean;
  can_discard: boolean;
  can_record_payment: boolean;
  can_void: boolean;
};

export type InvoiceDetail = {
  id: number;
  invoice_no: string | null;
  series: string;
  status: InvoiceStatus;
  document_type: InvoiceDocumentType;
  /** YYYY-MM-DD. Null for a draft. */
  issue_date: string | null;
  due_date: string | null;
  is_overdue: boolean;
  customer: InvoiceCustomer;
  customer_gstin: string | null;
  company: InvoiceCompany;
  branch: { id: number; name: string | null };
  sale: InvoiceSaleRef;
  items: InvoiceItem[];
  subtotal: Money;
  discount_total: Money;
  total_amount: Money;
  paid_amount: Money;
  balance_due: Money;
  payment_status: PaymentStatus;
  payments: SaleDetailPayment[];
  gst: InvoiceGst | null;
  notes: string | null;
  void_reason: string | null;
  created_by: { id: number; name: string | null } | null;
  issued_by: { id: number; name: string | null } | null;
  created_at: string;
  issued_at: string | null;
  history: SaleDetailHistory[];
  actions: InvoiceActions;
};

export type InvoiceListItem = {
  id: number;
  invoice_no: string | null;
  status: InvoiceStatus;
  document_type: InvoiceDocumentType;
  issue_date: string | null;
  due_date: string | null;
  is_overdue: boolean;
  customer: InvoiceCustomer;
  sale: InvoiceSaleRef;
  branch: { id: number; name: string | null };
  total_amount: Money;
  paid_amount: Money;
  balance_due: Money;
  payment_status: PaymentStatus;
};

/** Issued invoices in the user's scope, whatever filter the list has. */
export type InvoiceSummary = {
  outstanding_total: Money;
  overdue_total: Money;
  overdue_count: number;
  issued_month_count: number;
  issued_month_total: Money;
  draft_count: number;
};

export type InvoiceListResponse = { items: InvoiceListItem[]; total: number; page: number; limit: number; summary: InvoiceSummary };
