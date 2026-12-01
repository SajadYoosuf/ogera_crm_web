/**
 * The sales list's filter state, kept in the URL so a filtered view survives a refresh.
 * Pure functions only: the page reads and writes them through the router (see hooks/useSalesRegister.ts).
 */

import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  SALE_PAGE_SIZES,
  SALE_SORT_FIELDS,
  SALE_SOURCES,
  type OrderStatus,
  type PaymentStatus,
  type SaleSortField,
  type SaleSource,
} from "./types";
import type { SaleListQuery } from "./api/sales";

export type SalesUrlState = {
  q: string;
  order_status?: OrderStatus;
  payment_status?: PaymentStatus;
  source?: SaleSource;
  /** Only honoured for admin and manager; the page never sends it for staff. */
  branch_id?: number;
  from?: string;
  to?: string;
  sort_by: SaleSortField;
  sort_dir: "asc" | "desc";
  page: number;
  limit: number;
};

export const DEFAULT_SALES_STATE: SalesUrlState = {
  q: "",
  sort_by: "sold_at",
  sort_dir: "desc",
  page: 1,
  limit: 20,
};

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
  // JavaScript rolls 2026-02-31 over to March; accept only dates that survive a round trip.
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? undefined : value;
}

/** Reads the list state from URL search params. Unknown or malformed values fall back to the defaults. */
export function parseSalesState(params: URLSearchParams): SalesUrlState {
  const limit = positiveInt(params.get("limit"));
  const limitValue = limit && (SALE_PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_SALES_STATE.limit;
  const from = isoDate(params.get("from"));
  const to = isoDate(params.get("to"));
  return {
    q: (params.get("q") ?? "").slice(0, 120),
    order_status: oneOf(params.get("order_status"), ORDER_STATUSES),
    payment_status: oneOf(params.get("payment_status"), PAYMENT_STATUSES),
    source: oneOf(params.get("source"), SALE_SOURCES),
    branch_id: positiveInt(params.get("branch_id")),
    // A reversed range is passed on as-is; the server answers 422 and the list shows its message.
    from,
    to,
    sort_by: oneOf(params.get("sort_by"), SALE_SORT_FIELDS) ?? DEFAULT_SALES_STATE.sort_by,
    sort_dir: params.get("sort_dir") === "asc" ? "asc" : DEFAULT_SALES_STATE.sort_dir,
    page: positiveInt(params.get("page")) ?? DEFAULT_SALES_STATE.page,
    limit: limitValue,
  };
}

/** Writes the state back to URL search params. Default values are left out to keep URLs short. */
export function serializeSalesState(state: SalesUrlState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.order_status) params.set("order_status", state.order_status);
  if (state.payment_status) params.set("payment_status", state.payment_status);
  if (state.source) params.set("source", state.source);
  if (state.branch_id) params.set("branch_id", String(state.branch_id));
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.sort_by !== DEFAULT_SALES_STATE.sort_by) params.set("sort_by", state.sort_by);
  if (state.sort_dir !== DEFAULT_SALES_STATE.sort_dir) params.set("sort_dir", state.sort_dir);
  if (state.page !== DEFAULT_SALES_STATE.page) params.set("page", String(state.page));
  if (state.limit !== DEFAULT_SALES_STATE.limit) params.set("limit", String(state.limit));
  return params;
}

/** The API query for a state. `forHeads` decides whether the branch filter is sent at all. */
export function toApiQuery(state: SalesUrlState, forHeads: boolean): SaleListQuery {
  return {
    branch_id: forHeads ? state.branch_id : undefined,
    order_status: state.order_status,
    payment_status: state.payment_status,
    source: state.source,
    from: state.from,
    to: state.to,
    q: state.q.trim() || undefined,
    sort_by: state.sort_by,
    sort_dir: state.sort_dir,
    page: state.page,
    limit: state.limit,
  };
}

/** True when any filter (not paging or sorting) narrows the list. */
export function hasSalesFilters(state: SalesUrlState): boolean {
  return Boolean(state.q.trim() || state.order_status || state.payment_status || state.source || state.branch_id || state.from || state.to);
}
