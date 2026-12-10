import type { PeriodKey, PeriodQuery } from "./types";

export const PERIOD_OPTIONS: { key: Exclude<PeriodKey, "custom">; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "this_quarter", label: "This quarter" },
  { key: "this_year", label: "This year" },
];

const KEYS: PeriodKey[] = ["today", "7d", "30d", "this_quarter", "this_year", "custom"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const DEFAULT_PERIOD: PeriodQuery = { period: "30d" };

type Reader = { get(name: string): string | null };

/** Period from the URL. Anything unknown or half-filled falls back to the default instead of erroring. */
export function parsePeriod(params: Reader): PeriodQuery {
  const key = params.get("period") as PeriodKey | null;
  if (!key || !KEYS.includes(key)) return DEFAULT_PERIOD;
  if (key !== "custom") return { period: key };
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to || !DAY.test(from) || !DAY.test(to) || from > to) return DEFAULT_PERIOD;
  return { period: "custom", from, to };
}

/** URL query string for a period; the default is left out so the plain URL stays clean. */
export function serializePeriod(q: PeriodQuery): string {
  if (q.period === DEFAULT_PERIOD.period) return "";
  const params = new URLSearchParams({ period: q.period });
  if (q.period === "custom" && q.from && q.to) {
    params.set("from", q.from);
    params.set("to", q.to);
  }
  return params.toString();
}

/** Same period, ready to append to the API path. Always explicit so the cache key never depends on a default. */
export function apiPeriodParams(q: PeriodQuery): URLSearchParams {
  const params = new URLSearchParams({ period: q.period });
  if (q.period === "custom" && q.from && q.to) {
    params.set("date_from", q.from);
    params.set("date_to", q.to);
  }
  return params;
}
