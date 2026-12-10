/** Shapes returned by GET /reports/leads (routes/reports.py, services/report_service.py). */

export type LeadReportRow = {
  id: number;
  /** Printed id, e.g. "LEAD-007". */
  lead_code: string;
  customer_name: string | null;
  phone: string | null;
  email: string | null;
  source_id: number | null;
  source_name: string | null;
  /** Status slug, e.g. "pre_qualified". */
  status: string;
  /** Display label from the lead_statuses table. */
  status_label: string;
  assigned_to: number | null;
  assigned_name: string | null;
  /** UTC ISO timestamps with an explicit offset. */
  created_at: string;
  first_contact_at: string | null;
  /** Follow-up tasks scheduled on this lead (done or not). */
  followup_count: number;
  converted_at: string | null;
  lost_at: string | null;
  updated_at: string;
};

export type LeadReportStatusCount = { status: string; label: string; count: number };
export type LeadReportSourceCount = { source_id: number | null; source_name: string | null; count: number };

export type LeadReportSummary = {
  total: number;
  contacted: number;
  not_contacted: number;
  converted: number;
  lost: number;
  open: number;
  /** Follow-up tasks on the leads in this report, and how many are not completed yet. */
  followups_total: number;
  followups_pending: number;
  by_status: LeadReportStatusCount[];
  by_source: LeadReportSourceCount[];
};

export type LeadReportResponse = {
  summary: LeadReportSummary;
  items: LeadReportRow[];
  total: number;
  skip: number;
  limit: number;
  generated_at: string;
};

/** Filters the report screen and the PDF share. Dates are YYYY-MM-DD (business clock). */
export type LeadReportFilters = {
  from?: string;
  to?: string;
  employee?: number;
  status?: string;
};
