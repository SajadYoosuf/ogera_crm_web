/** The Revenue Report's filters and page live in the URL, so a filtered report survives reload, sharing and Back. */

import { defaultRange } from "../query";
import type { PaymentStatus, RevenueReportFilters } from "./types";

export const REVENUE_PAGE_SIZE = 25;
export const PAYMENT_STATUSES: PaymentStatus[] = ["paid", "partial", "unpaid", "refunded"];
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { paid: "Paid", partial: "Partially paid", unpaid: "Unpaid", refunded: "Refunded" };
export const METHOD_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card", bank: "Bank transfer", other: "Other" };

export type RevenueUrlState = RevenueReportFilters & { page: number };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseRevenueState(params: URLSearchParams, today?: string): RevenueUrlState {
  const fallback = defaultRange(today);
  const from = params.get("from");
  const to = params.get("to");
  const employee = Number(params.get("employee"));
  const page = Math.floor(Number(params.get("page")));
  const status = params.get("status") as PaymentStatus | null;
  const validFrom = from && DATE.test(from) ? from : fallback.from;
  const validTo = to && DATE.test(to) ? to : fallback.to;
  const [start, end] = validFrom <= validTo ? [validFrom, validTo] : [validTo, validFrom];
  return {
    from: start,
    to: end,
    employee: Number.isInteger(employee) && employee > 0 ? employee : undefined,
    status: status && PAYMENT_STATUSES.includes(status) ? status : undefined,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

export function serializeRevenueState(state: RevenueUrlState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.employee != null) params.set("employee", String(state.employee));
  if (state.status) params.set("status", state.status);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

export function toRevenueFilters(state: RevenueUrlState): RevenueReportFilters {
  return { from: state.from, to: state.to, employee: state.employee, status: state.status };
}
