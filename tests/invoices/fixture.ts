import type { InvoiceDetail } from "@/features/invoices/types";

/** An issued tax invoice with one 18% line, as GET /invoices/{id} returns it. */
export const base: InvoiceDetail = {
  id: 7, invoice_no: "INV/26-27/00007", series: "INV", status: "issued", document_type: "tax_invoice",
  issue_date: "2026-12-15", due_date: "2026-12-30", is_overdue: false,
  customer: { id: 1, name: "Asha Nair", phone: "9620000026", address: "House 1" }, customer_gstin: "32ABCDE1234F1Z5",
  company: { name: "Test Company", logo_url: null, signature_url: null, address: null, pan: null, phone: null, email: null, gstin: "32ABCDE1234F1Z5" },
  branch: { id: 1, name: "Malappuram" }, sale: { id: 3, sale_no: "2026-B001-00003", order_status: "placed" },
  items: [{ id: 1, product_name: "Steel Tank", hsn_code: "7309", quantity: "1.00", unit_price: "1180.00", discount: "0.00", line_total: "1180.00", gst_rate: "18.00", taxable_value: "1000.00", cgst: "90.00", sgst: "90.00", igst: "0.00" }],
  subtotal: "1180.00", discount_total: "0.00", total_amount: "1180.00", paid_amount: "0.00", balance_due: "1180.00", payment_status: "unpaid",
  payments: [], gst: { rates: [{ rate: "18.00", taxable_value: "1000.00", cgst: "90.00", sgst: "90.00" }], taxable_total: "1000.00", cgst_total: "90.00", sgst_total: "90.00", supply: "intra_state" },
  notes: null, void_reason: null, created_by: null, issued_by: null, created_at: "2026-12-15T05:59:52", issued_at: "2026-12-15T06:10:00Z", history: [],
  actions: { can_edit: false, can_issue: false, can_discard: false, can_record_payment: true, can_void: true },
};
