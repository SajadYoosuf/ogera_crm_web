/**
 * The one word an invoice shows in lists and on its page. The server stores only draft / issued / void;
 * "paid", "partly paid" and "overdue" come from the payments and the due date, so they are worked out here
 * from fields the server already sent.
 */

import type { InvoiceStatus } from "./types";
import type { PaymentStatus } from "@/features/sales/types";

export type InvoiceDisplay = "draft" | "unpaid" | "partial" | "overdue" | "paid" | "void";

export function invoiceDisplayStatus(invoice: { status: InvoiceStatus; payment_status: PaymentStatus; is_overdue: boolean }): InvoiceDisplay {
  if (invoice.status === "void") return "void";
  if (invoice.status === "draft") return "draft";
  if (invoice.payment_status === "paid") return "paid";
  if (invoice.is_overdue) return "overdue";
  return invoice.payment_status === "partial" ? "partial" : "unpaid";
}

export const INVOICE_DISPLAY_LABEL: Record<InvoiceDisplay, string> = {
  draft: "Draft",
  unpaid: "Unpaid",
  partial: "Partly paid",
  overdue: "Overdue",
  paid: "Paid",
  void: "Void",
};

/** Days until the due date (negative once past it), counted in whole calendar days. Null when there is no due date. */
export function daysUntilDue(dueDate: string | null, today: Date = new Date()): number | null {
  if (!dueDate) return null;
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((due.getTime() - start.getTime()) / 86_400_000);
}

/** "Due in 5 days", "Due today", "3 days overdue". Empty when it does not matter (no due date, or nothing owed). */
export function dueLabel(dueDate: string | null, owes: boolean, today: Date = new Date()): string {
  const days = daysUntilDue(dueDate, today);
  if (days === null || !owes) return "";
  if (days === 0) return "Due today";
  if (days > 0) return `Due in ${days} ${days === 1 ? "day" : "days"}`;
  return `${-days} ${days === -1 ? "day" : "days"} overdue`;
}

/** One line of the activity list. Payments reuse the sale wording; invoice steps get their own. */
export function invoiceHistoryLine(row: { entity_type: string; action: string; old_value: string | null; new_value: string | null }): string {
  if (row.entity_type === "sale_payment") return row.new_value ? `Payment of ₹${Number(row.new_value).toLocaleString("en-IN", { maximumFractionDigits: 2 })} recorded` : "Payment recorded";
  switch (row.action) {
    case "created": return row.new_value ? `Draft raised from sale ${row.new_value}` : "Draft raised";
    case "edited": return "Draft edited";
    case "discarded": return "Draft discarded";
    case "issued": return row.new_value ? `Issued as ${row.new_value}` : "Issued";
    case "voided": return row.new_value ? `Voided: ${row.new_value}` : "Voided";
    default: return row.action;
  }
}
