/**
 * Badges for invoice screens, in the same pill style as features/sales/components/SaleBadges.tsx.
 * The one status word comes from status.ts (draft / unpaid / partly paid / overdue / paid / void).
 */

import { INVOICE_DISPLAY_LABEL, invoiceDisplayStatus, type InvoiceDisplay } from "../status";
import type { InvoiceDetail, InvoiceDocumentType, InvoiceListItem } from "../types";

const BASE = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export const INVOICE_DISPLAY_CLASS: Record<InvoiceDisplay, string> = {
  draft: "bg-slate-100 text-slate-600",
  unpaid: "bg-sky-50 text-sky-700",
  partial: "bg-amber-50 text-amber-700",
  overdue: "bg-[#FDECEC] text-[#B42323]",
  paid: "bg-[#E6F4EC] text-[#0E4D3A]",
  void: "bg-slate-100 text-slate-500 line-through",
};

export function InvoiceStatusBadge({ invoice }: { invoice: Pick<InvoiceListItem | InvoiceDetail, "status" | "payment_status" | "is_overdue"> }) {
  const display = invoiceDisplayStatus(invoice);
  return <span className={`${BASE} ${INVOICE_DISPLAY_CLASS[display]}`}>{INVOICE_DISPLAY_LABEL[display]}</span>;
}

/** Shown only for a tax invoice (GST registered company); a plain invoice gets no badge. */
export function TaxInvoiceBadge({ documentType }: { documentType: InvoiceDocumentType }) {
  if (documentType !== "tax_invoice") return null;
  return <span className={`${BASE} bg-violet-50 text-violet-700`}>Tax invoice</span>;
}

/** The invoice's number, or a plain word while it is still a draft and has none. */
export function invoiceNumberLabel(invoice: { invoice_no: string | null }): string {
  return invoice.invoice_no ?? "Draft";
}
