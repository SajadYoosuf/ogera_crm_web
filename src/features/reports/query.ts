/** The report's filters and page live in the URL, so a filtered report can be reloaded, shared and used with Back. */

import { istToday, shiftDate } from "@/components/DatePicker";
import type { LeadReportFilters } from "./types";

export const REPORT_PAGE_SIZE = 25;

export type ReportUrlState = LeadReportFilters & { page: number };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** No dates in the URL means "the last 30 days", so the first open is never an unbounded query. */
export function defaultRange(today: string = istToday()): { from: string; to: string } {
  return { from: shiftDate(today, -29), to: today };
}

export function parseReportState(params: URLSearchParams, today: string = istToday()): ReportUrlState {
  const fallback = defaultRange(today);
  const from = params.get("from");
  const to = params.get("to");
  const employee = Number(params.get("employee"));
  const page = Math.floor(Number(params.get("page")));
  const validFrom = from && DATE.test(from) ? from : fallback.from;
  const validTo = to && DATE.test(to) ? to : fallback.to;
  // A reversed range would be rejected by the server; swap it instead of showing an error.
  const [start, end] = validFrom <= validTo ? [validFrom, validTo] : [validTo, validFrom];
  return {
    from: start,
    to: end,
    employee: Number.isInteger(employee) && employee > 0 ? employee : undefined,
    status: params.get("status") || undefined,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

export function serializeReportState(state: ReportUrlState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.employee != null) params.set("employee", String(state.employee));
  if (state.status) params.set("status", state.status);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

export function toFilters(state: ReportUrlState): LeadReportFilters {
  return { from: state.from, to: state.to, employee: state.employee, status: state.status };
}
