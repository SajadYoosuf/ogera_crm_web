/**
 * Pure helpers for the sale detail page: payment form checks, history wording, and dates.
 * The server checks the same rules; these run first so the user sees the problem before saving.
 */

import { toPaise } from "./money";
import type { Money, PaymentMethod, SaleDetailHistory } from "./types";

/** Date and time in Asia/Kolkata, e.g. "5 Jan 2026, 10:30 am". */
export function formatDateTimeIst(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export type PaymentDraft = {
  amount: string;
  method: PaymentMethod;
  otherNote: string;
};

/** Returns a message for the first problem with the payment form, or null when it can be sent. */
export function paymentFormError(draft: PaymentDraft, balanceDue: Money): string | null {
  const balance = toPaise(balanceDue) ?? 0;
  const amount = toPaise(draft.amount);
  if (amount === null || amount <= 0) return "Enter an amount greater than zero.";
  if (amount > balance) return `The amount is more than the balance due (₹${balanceDue}).`;
  if (draft.method === "other" && draft.otherNote.trim() === "") return "Say what the 'other' payment was.";
  return null;
}

const ACTION_WORDS: Record<string, string> = {
  created: "Created",
  status_changed: "Status changed",
  items_changed: "Items changed",
};

/** "10000.00" → "₹10,000"; anything that is not a number is shown as it came. */
function rupeeText(value: string): string {
  const n = Number(value);
  return Number.isFinite(n) ? `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : value;
}

/** One readable line per history row, e.g. "Status changed: placed → confirmed". */
export function historyLine(row: SaleDetailHistory): string {
  if (row.entity_type === "sale_payment") {
    return row.new_value ? `Payment of ${rupeeText(row.new_value)} recorded` : "Payment recorded";
  }
  const word = ACTION_WORDS[row.action] ?? row.action;
  if (row.old_value && row.new_value) {
    if (row.action === "items_changed") return `${word}: total ${rupeeText(row.old_value)} → ${rupeeText(row.new_value)}`;
    return `${word}: ${row.old_value} → ${row.new_value}`;
  }
  if (row.new_value) return `${word}: ${row.new_value}`;
  return word;
}
