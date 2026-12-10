/** Display helpers for the Sales Report. Money stays a decimal string until it is shown. */

import { formatDay } from "../format";

const GROUPING = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** "₹50,000" / "₹1,23,456.50". "—" for nothing. */
export function rupees(value: string | null | undefined): string {
  if (value == null || value === "") return "—";
  const n = Number(value);
  return Number.isFinite(n) ? `₹${GROUPING.format(n)}` : "—";
}

/** The PDF's built-in font has no rupee sign, so the PDF writes "Rs. 50,000" (as the quotation PDF does). */
export function rupeesPdf(value: string | null | undefined): string {
  const text = rupees(value);
  return text === "—" ? text : text.replace("₹", "Rs. ");
}

/** A date-only value from the API (YYYY-MM-DD): "15 Dec". */
export function formatDateOnly(value: string | null | undefined, now: Date = new Date()): string {
  return value ? formatDay(`${value}T00:00:00+05:30`, now) : "—";
}

/** True when an open deal's expected closing date has passed (dates compared as YYYY-MM-DD in IST). */
export function isOverdue(expected: string | null, status: string, today: string): boolean {
  return status === "open" && !!expected && expected < today;
}
