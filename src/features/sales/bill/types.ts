/**
 * Response of GET /sales/{id}/bill (backend services/sale_bill_service.py).
 *
 * One answer holds everything the printed bill needs, including the company block, because staff
 * cannot read /settings/company. Money is a decimal string; the tax split is computed on the server.
 */

import type { OrderStatus, PaymentMethod, PaymentStatus } from "../types";

export type BillDocumentType = "bill" | "tax_invoice";

export type BillCompany = {
  name: string;
  logo_url: string | null;
  signature_url: string | null;
  address: string | null;
  pan: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
};

export type BillItem = {
  product_name: string;
  hsn_code: string | null;
  quantity: string;
  unit_price: string;
  discount: string;
  line_total: string;
  gst_rate: string | null;
  taxable_value: string;
  cgst: string;
  sgst: string;
};

export type BillPayment = {
  amount: string;
  method: PaymentMethod;
  other_note: string | null;
  reference: string | null;
  paid_at: string;
};

export type BillGstRate = { rate: string; taxable_value: string; cgst: string; sgst: string };

export type BillGst = {
  rates: BillGstRate[];
  taxable_total: string;
  cgst_total: string;
  sgst_total: string;
  supply: "intra_state";
};

export type SaleBill = {
  document_type: BillDocumentType;
  sale_no: string;
  sold_at: string;
  order_status: OrderStatus;
  cancel_reason: string | null;
  notes: string | null;
  branch: { id: number; name: string | null };
  company: BillCompany;
  customer: { name: string | null; phone: string; address: string | null };
  items: BillItem[];
  subtotal: string;
  discount_total: string;
  total_amount: string;
  paid_amount: string;
  balance_due: string;
  payment_status: PaymentStatus;
  payments: BillPayment[];
  gst: BillGst | null;
};
