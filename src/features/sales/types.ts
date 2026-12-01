/**
 * Sales module types. Mirrors the backend tables in migrations/004_sales_module.sql and the
 * response of GET /sales (schemas/sale.py in the backend).
 *
 * Money comes back from the API as a string (Decimal), so it stays a string here; format it
 * with formatRupees() from lib/shared/format.ts when showing it.
 *
 * Payment status is never stored. The server derives it from total_amount minus the payments
 * received, so the UI only reads `payment_status`.
 */

export const SALE_SOURCES = ["pipeline", "direct"] as const;
export type SaleSource = (typeof SALE_SOURCES)[number];

export const ORDER_STATUSES = ["placed", "confirmed", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "partial", "paid"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_METHODS = ["cash", "upi", "card", "bank", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const SALE_SORT_FIELDS = ["sold_at", "total_amount"] as const;
export type SaleSortField = (typeof SALE_SORT_FIELDS)[number];

export const SALE_PAGE_SIZES = [10, 20, 50, 100] as const;

/** A money amount as the API sends it: a decimal string with 2 places, e.g. "649.98". */
export type Money = string;

export type SaleListItem = {
  id: number;
  sale_no: string;
  /** ISO datetime, e.g. "2026-11-05T10:00:00". */
  sold_at: string;
  source: SaleSource;
  order_status: OrderStatus;
  customer: { id: number; name: string | null; phone: string };
  branch: { id: number; name: string };
  created_by: { id: number; name: string | null };
  /** e.g. "Steel Tank ×1, Stand ×2 +1 more". */
  items_summary: string;
  item_count: number;
  total_amount: Money;
  paid_amount: Money;
  balance_due: Money;
  payment_status: PaymentStatus;
  cancel_reason: string | null;
};

export type SaleListResponse = {
  items: SaleListItem[];
  total: number;
  page: number;
  limit: number;
};
