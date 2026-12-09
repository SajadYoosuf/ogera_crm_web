/** Shapes returned by GET /reports/sales (routes/reports.py, services/sales_report_service.py). Money is a decimal string. */

export type DealStatus = "open" | "won" | "lost";

export type SalesReportRow = {
  /** The contact id. */
  id: number;
  /** Printed ids, e.g. "DEAL-007", "LEAD-012" (or "CUST-007" when the contact did not come from a lead). */
  deal_code: string;
  customer_code: string;
  lead_id: number | null;
  /** "Customer - first product". */
  deal_name: string;
  customer_name: string;
  product: string | null;
  deal_value: string;
  status: DealStatus;
  stage: string;
  stage_slug: string;
  assigned_to: number | null;
  assigned_name: string | null;
  /** UTC ISO timestamp. */
  created_at: string;
  /** YYYY-MM-DD, the date the live quotation holds until. */
  expected_closing_date: string | null;
  /** UTC ISO timestamp the deal was won or lost; null while open. */
  closed_at: string | null;
  /** What the won deal was billed (cancelled sales excluded); null until a sale is recorded. */
  final_amount: string | null;
  lost_reason: string | null;
};

export type SalesReportSummary = {
  total: number;
  open: number;
  won: number;
  lost: number;
  /** Won as a percent of won + lost; null when nothing has closed. */
  win_rate: number | null;
  open_value: string;
  won_value: string;
  lost_value: string;
  /** Billed on won deals. */
  sales_amount: string;
  by_stage: { stage: string; slug: string; count: number; value: string }[];
  loss_reasons: { reason: string; count: number }[];
};

export type SalesReportResponse = {
  summary: SalesReportSummary;
  items: SalesReportRow[];
  total: number;
  skip: number;
  limit: number;
  generated_at: string;
};

export type SalesReportFilters = {
  from?: string;
  to?: string;
  employee?: number;
  status?: DealStatus;
};
