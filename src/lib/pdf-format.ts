/**
 * Formatting shared by server-rendered PDFs. Built-in Helvetica has no rupee glyph, so money is "Rs."
 * with Indian digit grouping. These take the decimal strings the API sends and only format them.
 */

/** Decimal string or number to "Rs. 1,23,456.00". */
export function pdfMoney(v: string | number | null | undefined): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "Rs. 0.00";
  return `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Decimal string or number to "1,23,456.00" (no currency prefix), for tight table columns. */
export function pdfAmount(v: string | number | null | undefined): string {
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return "0.00";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** ISO datetime to "14 Jan 2026" in India time, so the printed date matches what staff saw. */
export function pdfDate(v: string | null | undefined): string {
  if (!v) return "-";
  // The API sends UTC timestamps, sometimes without the Z.
  const hasZone = /[zZ]|[+-]\d{2}:?\d{2}$/.test(v);
  const d = new Date(v.includes("T") && !hasZone ? `${v}Z` : v);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ""}`;
}

function threeDigits(n: number): string {
  if (n >= 100) {
    const rest = n % 100;
    return `${ONES[Math.floor(n / 100)]} Hundred${rest ? ` ${twoDigits(rest)}` : ""}`;
  }
  return twoDigits(n);
}

/** Amount in words, Indian system: "Eleven Thousand Eight Hundred Rupees Only". */
export function pdfAmountInWords(amount: string | number | null | undefined): string {
  const n = Math.round(Number(amount ?? 0) * 100) / 100;
  if (!Number.isFinite(n) || n <= 0) return "Zero Rupees Only";
  const rupees = Math.floor(n);
  const paise = Math.round((n - rupees) * 100);
  const parts: string[] = [];
  const crore = Math.floor(rupees / 10000000);
  const lakh = Math.floor((rupees % 10000000) / 100000);
  const thousand = Math.floor((rupees % 100000) / 1000);
  const rest = rupees % 1000;
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${threeDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));
  let out = `${parts.join(" ") || "Zero"} Rupees`;
  if (paise) out += ` and ${twoDigits(paise)} Paise`;
  return `${out} Only`;
}
