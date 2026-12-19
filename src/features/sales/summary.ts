/**
 * Figures for the dashboard at the top of the Sales page. Pure functions only; the data is loaded
 * by hooks/useSalesSummary.ts from GET /sales (there is no summary endpoint, so the period's sales
 * are read page by page and added up here).
 *
 * Rules:
 *   - Cancelled sales are not revenue. They are counted separately.
 *   - Revenue = total_amount, Collected = paid_amount, Outstanding = balance_due, all of live sales.
 *   - Days are calendar days in India time (IST), the same days the date filter uses.
 */

import type { OrderStatus, SaleListItem } from "./types";

export type SummaryPeriod = {
  /** YYYY-MM-DD, inclusive. */
  from: string;
  /** YYYY-MM-DD, inclusive. */
  to: string;
  /** True when the page has no date filter and the dashboard falls back to this month. */
  isDefault: boolean;
};

export type SalesTotals = {
  revenue: number;
  collected: number;
  outstanding: number;
  /** Live (not cancelled) sales. */
  count: number;
  cancelled: number;
  unpaid: number;
  partial: number;
  paid: number;
  byOrderStatus: Record<OrderStatus, number>;
};

export type TrendPoint = { key: string; label: string; revenue: number; collected: number };

const IST_OFFSET_MS = 330 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Longest period drawn one point per day; longer periods are drawn one point per month. */
export const MAX_DAILY_POINTS = 62;

const toMs = (key: string) => Date.parse(`${key}T00:00:00Z`);
const toKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const money = (value: string | null | undefined) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** The IST calendar day a sale belongs to, from its sold_at timestamp. */
export function istDay(soldAt: string): string {
  const ms = Date.parse(soldAt);
  if (Number.isNaN(ms)) return soldAt.slice(0, 10);
  // A timestamp without a zone is already local (IST) time.
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(soldAt);
  return toKey(hasZone ? ms + IST_OFFSET_MS : ms);
}

/** The period the dashboard shows: the page's date filter, or this month so far. */
export function resolvePeriod(from: string | undefined, to: string | undefined, today: string): SummaryPeriod {
  if (from || to) {
    const start = from ?? to!;
    const end = to ?? today;
    // The list sends a reversed range as typed (the server rejects it); the dashboard reads it the right way round.
    return start <= end ? { from: start, to: end, isDefault: false } : { from: end, to: start, isDefault: false };
  }
  return { from: `${today.slice(0, 8)}01`, to: today, isDefault: true };
}

/** Number of days in a period, counting both ends. */
export function periodDays(period: Pick<SummaryPeriod, "from" | "to">): number {
  return Math.round((toMs(period.to) - toMs(period.from)) / DAY_MS) + 1;
}

/**
 * The period to compare with. This month so far compares with the same days of last month
 * (1–11 Dec against 1–11 Nov); any other range compares with the same number of days just before it.
 */
export function previousPeriod(period: SummaryPeriod): Pick<SummaryPeriod, "from" | "to"> {
  if (period.isDefault) {
    const [y, m] = period.from.split("-").map(Number);
    const prevStart = toKey(Date.UTC(y, m - 2, 1));
    const prevMonthEnd = toKey(Date.UTC(y, m - 1, 0));
    const sameDay = toKey(Date.UTC(y, m - 2, Number(period.to.slice(8, 10))));
    return { from: prevStart, to: sameDay < prevMonthEnd ? sameDay : prevMonthEnd };
  }
  const days = periodDays(period);
  const end = toMs(period.from) - DAY_MS;
  return { from: toKey(end - (days - 1) * DAY_MS), to: toKey(end) };
}

export function emptyTotals(): SalesTotals {
  return {
    revenue: 0, collected: 0, outstanding: 0, count: 0, cancelled: 0, unpaid: 0, partial: 0, paid: 0,
    byOrderStatus: { placed: 0, confirmed: 0, delivered: 0, cancelled: 0 },
  };
}

export function sumSales(rows: SaleListItem[]): SalesTotals {
  const totals = emptyTotals();
  for (const row of rows) {
    totals.byOrderStatus[row.order_status] = (totals.byOrderStatus[row.order_status] ?? 0) + 1;
    if (row.order_status === "cancelled") {
      totals.cancelled += 1;
      continue;
    }
    totals.count += 1;
    totals.revenue += money(row.total_amount);
    totals.collected += money(row.paid_amount);
    totals.outstanding += money(row.balance_due);
    if (row.payment_status === "paid") totals.paid += 1;
    else if (row.payment_status === "partial") totals.partial += 1;
    else totals.unpaid += 1;
  }
  return totals;
}

/** Revenue and collections per day (or per month for long periods), with empty days filled in. */
export function buildTrend(rows: SaleListItem[], period: Pick<SummaryPeriod, "from" | "to">): TrendPoint[] {
  const daily = periodDays(period) <= MAX_DAILY_POINTS;
  const bucketOf = (day: string) => (daily ? day : day.slice(0, 7));
  const points = new Map<string, TrendPoint>();

  if (daily) {
    for (let ms = toMs(period.from); ms <= toMs(period.to); ms += DAY_MS) {
      const key = toKey(ms);
      points.set(key, { key, label: `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}`, revenue: 0, collected: 0 });
    }
  } else {
    const [y0, m0] = period.from.split("-").map(Number);
    const [y1, m1] = period.to.split("-").map(Number);
    for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? (y += 1, m = 1) : (m += 1)) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      points.set(key, { key, label: `${MONTHS[m - 1]} ${String(y).slice(2)}`, revenue: 0, collected: 0 });
    }
  }

  for (const row of rows) {
    if (row.order_status === "cancelled") continue;
    const point = points.get(bucketOf(istDay(row.sold_at)));
    if (!point) continue;
    point.revenue += money(row.total_amount);
    point.collected += money(row.paid_amount);
  }
  return [...points.values()];
}

/** Change from the previous period as a whole percentage. Null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** "This month", "11 Dec 2026" or "1 Dec – 11 Dec 2026". */
export function periodLabel(period: SummaryPeriod): string {
  if (period.isDefault) return "This month";
  const fmt = (key: string, withYear: boolean) =>
    `${Number(key.slice(8, 10))} ${MONTHS[Number(key.slice(5, 7)) - 1]}${withYear ? ` ${key.slice(0, 4)}` : ""}`;
  if (period.from === period.to) return fmt(period.from, true);
  const sameYear = period.from.slice(0, 4) === period.to.slice(0, 4);
  return `${fmt(period.from, !sameYear)} – ${fmt(period.to, true)}`;
}
