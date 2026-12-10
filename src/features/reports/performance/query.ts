/** The report's filters live in the URL, so a filtered report survives reload, sharing and Back. */

import { defaultRange } from "../query";
import type { PerformanceFilters } from "./types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parsePerformanceState(params: URLSearchParams, today?: string): PerformanceFilters {
  const fallback = defaultRange(today);
  const from = params.get("from");
  const to = params.get("to");
  const employee = Number(params.get("employee"));
  const validFrom = from && DATE.test(from) ? from : fallback.from;
  const validTo = to && DATE.test(to) ? to : fallback.to;
  const [start, end] = validFrom <= validTo ? [validFrom, validTo] : [validTo, validFrom];
  return { from: start, to: end, employee: Number.isInteger(employee) && employee > 0 ? employee : undefined };
}

export function serializePerformanceState(state: PerformanceFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.employee != null) params.set("employee", String(state.employee));
  return params;
}
