/**
 * Shared display-formatting helpers used across multiple features.
 *
 * WHY: formatDate, rupees, and initials were copy-pasted in sales, products,
 * and employees pages. Centralising them makes the UI consistent everywhere.
 */

/**
 * Formats an ISO date (YYYY-MM-DD) or datetime (YYYY-MM-DDTHH:mm:ss…) for Indian locale display,
 * e.g. "5 Jan 2025". Unparseable values show "—" rather than "Invalid Date".
 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = value.includes("T") ? new Date(value) : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Formats a rupee amount with Indian grouping, e.g. "₹1,23,456.00". Null → "—". */
export function formatRupees(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/** Returns today's date as an ISO string in Asia/Kolkata timezone (YYYY-MM-DD). */
export function todayIso(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

/** Up to two initials from a full name, e.g. "Sajad Yoosuf" → "SY". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * A rupee amount shortened the Indian way, for tight spaces such as board cards:
 * ₹950, ₹45K, ₹4.8L (lakh), ₹1.2Cr (crore). Show the full amount with formatRupees where there is room.
 */
export function formatRupeesShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const trim = (n: number) => (n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ""));
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
}
