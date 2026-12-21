/**
 * The invoice register's filter state, kept in the URL so a filtered view survives a refresh.
 * Pure functions only: the page reads and writes them through the router (see hooks/useInvoicesRegister.ts).
 */

import type { InvoiceListQuery } from "./api/invoices";
import { INVOICE_FILTER_STATUSES, INVOICE_PAGE_SIZES, type InvoiceFilterStatus } from "./types";

export type PaymentFilter = "unpaid" | "partial" | "paid";
const PAYMENT_FILTERS: readonly PaymentFilter[] = ["unpaid", "partial", "paid"];

export type InvoicesUrlState = {
  q: string;
  status?: InvoiceFilterStatus;
  payment_status?: PaymentFilter;
  branch_id?: number;
  from?: string;
  to?: string;
  page: number;
  limit: number;
};

export const DEFAULT_INVOICES_STATE: InvoicesUrlState = { q: "", page: 1, limit: 20 };

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function positiveInt(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

function isoDate(value: string | null): string | undefined {
  if (value === null || !DATE_PATTERN.test(value)) return undefined;
  // 2026-02-31 rolls over to March in JavaScript; accept only dates that survive a round trip.
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? undefined : value;
}

export function parseInvoicesQuery(params: URLSearchParams): InvoicesUrlState {
  const limit = positiveInt(params.get("limit"));
  return {
    q: (params.get("q") ?? "").trim().slice(0, 120),
    status: oneOf(params.get("status"), INVOICE_FILTER_STATUSES),
    payment_status: oneOf(params.get("payment"), PAYMENT_FILTERS),
    branch_id: positiveInt(params.get("branch")),
    from: isoDate(params.get("from")),
    to: isoDate(params.get("to")),
    page: positiveInt(params.get("page")) ?? 1,
    limit: limit && (INVOICE_PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_INVOICES_STATE.limit,
  };
}

/** Only values that differ from the defaults go in the URL, so a clean register has a clean address. */
export function serializeInvoicesQuery(state: InvoicesUrlState): string {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.status) params.set("status", state.status);
  if (state.payment_status) params.set("payment", state.payment_status);
  if (state.branch_id) params.set("branch", String(state.branch_id));
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.limit !== DEFAULT_INVOICES_STATE.limit) params.set("limit", String(state.limit));
  return params.toString();
}

export function hasInvoiceFilters(state: InvoicesUrlState): boolean {
  return Boolean(state.q || state.status || state.payment_status || state.branch_id || state.from || state.to);
}

/** The branch filter is for admin and manager only; the server ignores it for staff, and so does this. */
export function toApiQuery(state: InvoicesUrlState, forHeads: boolean): InvoiceListQuery {
  return {
    q: state.q || undefined,
    status: state.status,
    payment_status: state.payment_status,
    branch_id: forHeads ? state.branch_id : undefined,
    from: state.from,
    to: state.to,
    page: state.page,
    limit: state.limit,
  };
}
