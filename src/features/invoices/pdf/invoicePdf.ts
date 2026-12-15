/**
 * Pure helpers for the invoice PDF (InvoiceDocument.tsx) and its download button. No react-pdf here, so they
 * are unit-tested on their own (tests/invoices/invoicePdf.test.ts).
 *
 * Built-in Helvetica has no ₹ glyph, so money on the PDF is written "Rs." with Indian grouping.
 */

import type { InvoiceDetail } from "../types";

/** The heading on the document: TAX INVOICE when the company is GST registered, otherwise INVOICE. */
export function invoiceTitle(invoice: Pick<InvoiceDetail, "document_type">): string {
  return invoice.document_type === "tax_invoice" ? "TAX INVOICE" : "INVOICE";
}

/** "INV/26-27/00007" -> "invoice-INV-26-27-00007.pdf". Slashes are not allowed in file names. */
export function invoicePdfFileName(invoiceNo: string): string {
  return `invoice-${invoiceNo.replace(/[\\/:*?"<>|\s]+/g, "-")}.pdf`;
}

/** Decimal string or number -> "Rs. 1,23,456.00". */
export function pdfMoney(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "Rs. 0.00";
  return `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** YYYY-MM-DD or ISO datetime -> "14 Jan 2026"; empty -> "—". */
export function pdfDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

/** "18.00" -> "18%", "2.50" -> "2.5%", null -> "—". */
export function gstRateLabel(rate: string | null | undefined): string {
  if (rate === null || rate === undefined || rate === "") return "—";
  const n = Number(rate);
  return Number.isFinite(n) ? `${n}%` : "—";
}

/** Half of a GST rate, for the CGST and SGST columns: "18.00" -> "9%". */
export function halfRateLabel(rate: string | null | undefined): string {
  if (rate === null || rate === undefined || rate === "") return "—";
  const n = Number(rate);
  return Number.isFinite(n) ? `${n / 2}%` : "—";
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  return `${TENS[Math.floor(n / 10)]}${n % 10 !== 0 ? `-${ONES[n % 10]}` : ""}`;
}

function threeDigits(n: number): string {
  if (n >= 100) {
    const rest = n % 100;
    return `${ONES[Math.floor(n / 100)]} Hundred${rest > 0 ? ` ${twoDigits(rest)}` : ""}`;
  }
  return twoDigits(n);
}

/** Amount in words, Indian system (lakh, crore): "One Thousand One Hundred Eighty Rupees Only". */
export function amountInWords(amount: string | number | null | undefined): string {
  const paiseTotal = Math.round(Number(amount ?? 0) * 100);
  if (!Number.isFinite(paiseTotal) || paiseTotal <= 0) return "Zero Rupees Only";
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;

  const parts: string[] = [];
  const crore = Math.floor(rupees / 10_000_000);
  const lakh = Math.floor((rupees % 10_000_000) / 100_000);
  const thousand = Math.floor((rupees % 100_000) / 1000);
  const rest = rupees % 1000;
  if (crore > 0) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest > 0) parts.push(threeDigits(rest));

  let words = `${parts.join(" ") || "Zero"} Rupees`;
  if (paise > 0) words += ` and ${twoDigits(paise)} Paise`;
  return `${words} Only`;
}
