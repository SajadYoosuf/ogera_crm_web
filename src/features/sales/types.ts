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

// ── New sale (POST /sales), customer lookup and restore ──────────────────────

export type CustomerBranch = { id: number; name: string | null } | null;

/** Customer card for an existing live contact (GET /sales/customer-lookup). */
export type CustomerCard = {
  id: number;
  name: string | null;
  phone: string;
  branch: CustomerBranch;
  owner: { id: number; name: string | null } | null;
  last_purchase_at: string | null;
  open_balance: Money;
};

/** Card for an open lead with this number. */
export type LeadCard = {
  id: number;
  name: string | null;
  phone: string;
  status: string;
  branch: CustomerBranch;
  owner: { id: number; name: string | null } | null;
};

export type CustomerLookup =
  | { status: "none"; contact: null; lead: null }
  | { status: "contact"; contact: CustomerCard; lead: null }
  | { status: "lead"; contact: null; lead: LeadCard }
  | { status: "deleted_contact"; contact: { id: number; name: string | null; phone: string }; lead: null };

export type SaleLinePayload = {
  product_id?: number | null;
  name?: string | null;
  quantity: string;
  unit_price: string;
  discount: string;
  price_override_reason?: string | null;
};

export type SalePaymentPayload = {
  amount: string;
  method: PaymentMethod;
  other_note?: string | null;
  reference?: string | null;
};

export type SaleCreatePayload = {
  phone: string;
  name?: string | null;
  contact_id?: number | null;
  lead_id?: number | null;
  branch_id: number;
  source: SaleSource;
  items: SaleLinePayload[];
  payments: SalePaymentPayload[];
  /** ISO datetime with offset. Managers and admins only. */
  sold_at?: string;
  notes?: string | null;
  idempotency_key: string;
};

export type SaleCreateResult = {
  id: number;
  sale_no: string;
  contact_id: number;
  lead_id: number | null;
  branch_id: number;
  source: SaleSource;
  order_status: OrderStatus;
  sold_at: string;
  customer_match: "contact" | "lead" | "new";
  replayed: boolean;
  total_amount: Money;
  paid_amount: Money;
  balance_due: Money;
  payment_status: PaymentStatus;
};

// ── Sale detail (GET /sales/{id}) and changes ────────────────────────────────

export type SaleRefPerson = { id: number; name: string | null } | null;

export type SaleDetailItem = {
  id: number;
  product_id: number | null;
  product_name: string;
  quantity: string;
  unit_price: Money;
  discount: Money;
  line_total: Money;
  /** GST snapshot taken when the sale was made. null = sold without GST. */
  gst_rate?: string | null;
  hsn_code?: string | null;
};

export type SaleDetailPayment = {
  id: number;
  amount: Money;
  method: PaymentMethod;
  other_note: string | null;
  reference: string | null;
  /** ISO datetime with offset. */
  paid_at: string;
  recorded_by: SaleRefPerson;
};

export type SaleDetailHistory = {
  id: number;
  /** 'sale' or 'sale_payment'. */
  entity_type: string;
  /** e.g. 'created', 'status_changed', 'items_changed', 'created' for a payment. */
  action: string;
  actor: SaleRefPerson;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
};

/** What the signed-in user may do right now. The server enforces the same rules on every call. */
export type SaleDetailActions = {
  can_record_payment: boolean;
  can_cancel: boolean;
  can_edit_items: boolean;
  next_statuses: Array<Exclude<OrderStatus, "placed" | "cancelled">>;
};

export type SaleDetail = {
  id: number;
  sale_no: string;
  sold_at: string;
  source: SaleSource;
  order_status: OrderStatus;
  cancel_reason: string | null;
  notes: string | null;
  branch: { id: number; name: string | null };
  created_by: SaleRefPerson;
  customer: { id: number; name: string | null; phone: string };
  items: SaleDetailItem[];
  subtotal: Money;
  discount_total: Money;
  total_amount: Money;
  paid_amount: Money;
  balance_due: Money;
  payment_status: PaymentStatus;
  payments: SaleDetailPayment[];
  history: SaleDetailHistory[];
  actions: SaleDetailActions;
};
