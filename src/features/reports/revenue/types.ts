/** Shapes returned by GET /reports/revenue (routes/reports.py, services/revenue_report_service.py). Money is a decimal string. */

export type PaymentStatus = "paid" | "partial" | "unpaid" | "refunded";
export type PaymentMethod = "cash" | "upi" | "card" | "bank" | "other";

/** One row is one invoice (sale) with its payments folded in. */
export type RevenueReportRow = {
  /** The sale id. */
  id: number;
  /** "PAY-014": the latest payment on the invoice; null when nothing has been paid. */
  payment_code: string | null;
  payment_count: number;
  invoice_no: string;
  /** "DEAL-007", the same code the Sales Report uses. */
  deal_code: string;
  customer_name: string;
  invoice_amount: string;
  paid_amount: string;
  balance_due: string;
  /** A cancelled sale that had taken money counts as refunded in full; every other sale is 0. */
  refunded_amount: string;
  status: PaymentStatus;
  /** UTC ISO timestamp of the latest payment. */
  payment_date: string | null;
  method: PaymentMethod | null;
  methods: PaymentMethod[];
  /** The CRM does not record a due date yet, so this is always null. */
  due_date: string | null;
  sold_at: string;
  assigned_to: number;
  assigned_name: string | null;
};

export type RevenueReportSummary = {
  total: number;
  invoiced: string;
  collected: string;
  outstanding: string;
  refunded: string;
  net_revenue: string;
  /** Collected as a percent of invoiced; null when nothing was invoiced. */
  collection_rate: number | null;
  by_status: { status: PaymentStatus; count: number; amount: string }[];
  by_method: { method: string; label: string; count: number; amount: string }[];
};

export type RevenueReportResponse = {
  summary: RevenueReportSummary;
  items: RevenueReportRow[];
  total: number;
  skip: number;
  limit: number;
  generated_at: string;
};

export type RevenueReportFilters = {
  from?: string;
  to?: string;
  employee?: number;
  status?: PaymentStatus;
};
