/** Display helpers for the Lead Report. API timestamps are UTC; everything is shown on the business clock (IST). */

import { parseApiDate } from "@/lib/date-time";

const TZ = "Asia/Kolkata";

function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-IN", { timeZone: TZ, ...options }).formatToParts(date)) out[part.type] = part.value;
  return out;
}

const yearOf = (date: Date) => parts(date, { year: "numeric" }).year;

/** "08 Dec, 10:30 AM". The year is added when it is not the current one. "—" when empty. */
export function formatDateTime(value: string | null | undefined, now: Date = new Date()): string {
  const date = parseApiDate(value);
  if (!date) return "—";
  const day = parts(date, { day: "2-digit", month: "short" });
  const time = parts(date, { hour: "numeric", minute: "2-digit", hour12: true });
  const year = yearOf(date) === yearOf(now) ? "" : ` ${yearOf(date)}`;
  return `${day.day} ${day.month}${year}, ${time.hour}:${time.minute} ${time.dayPeriod.toUpperCase()}`;
}

/** "10 Dec" (with the year when it is not the current one). "—" when empty. */
export function formatDay(value: string | null | undefined, now: Date = new Date()): string {
  const date = parseApiDate(value);
  if (!date) return "—";
  const day = parts(date, { day: "2-digit", month: "short" });
  return `${day.day} ${day.month}${yearOf(date) === yearOf(now) ? "" : ` ${yearOf(date)}`}`;
}

/** How long the customer waited for a first contact: "12 min", "2 h 5 min", "3 d". null when never contacted. */
export function responseTime(createdAt: string, firstContactAt: string | null): string | null {
  const start = parseApiDate(createdAt);
  const end = parseApiDate(firstContactAt);
  if (!start || !end) return null;
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  if (minutes <= 0) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

/** Share as a whole percent: "42%". "0%" when there is nothing to divide by. */
export function percent(part: number, whole: number): string {
  return whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";
}

/** "8 Dec 2026 – 14 Dec 2026"-style label for the chosen range. */
export function rangeLabel(from?: string, to?: string): string {
  const fmt = (value: string) => formatDay(`${value}T00:00:00+05:30`, new Date(0));
  if (from && to) return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
  if (from) return `From ${fmt(from)}`;
  if (to) return `Until ${fmt(to)}`;
  return "All time";
}
