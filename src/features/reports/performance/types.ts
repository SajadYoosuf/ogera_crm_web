/** Shapes returned by GET /reports/employee-performance (routes/reports.py, services/employee_performance_report_service.py). Money is a decimal string. */

export type PerformanceRow = {
  employee_id: number;
  name: string;
  role: string;
  role_name: string;
  /** 1 = best seller; ties fall back to conversions, then leads worked. */
  rank: number;
  /** Leads created in the range that are assigned to the employee now. */
  assigned_leads: number;
  /** Of those, the ones with at least one logged activity. */
  contacted_leads: number;
  /** Percent of assigned leads that were contacted; null when none were assigned. */
  contact_rate: number | null;
  /** Follow-ups the employee completed in the range. */
  completed_followups: number;
  /** Follow-ups still open right now (ignores the range). */
  pending_followups: number;
  overdue_followups: number;
  /** Leads this person converted in the period, however old the lead. */
  converted_leads: number;
  /** Of the leads assigned in the period, the percent now converted; null when none were assigned. */
  conversion_rate: number | null;
  sales_count: number;
  sales_value: string;
};

export type PerformanceSummary = {
  employees: number;
  active_employees: number;
  assigned_leads: number;
  contacted_leads: number;
  contact_rate: number | null;
  completed_followups: number;
  pending_followups: number;
  overdue_followups: number;
  converted_leads: number;
  conversion_rate: number | null;
  sales_count: number;
  sales_value: string;
  top_employee: { employee_id: number; name: string; sales_value: string; converted_leads: number } | null;
};

export type PerformanceReportResponse = {
  summary: PerformanceSummary;
  items: PerformanceRow[];
  total: number;
  generated_at: string;
};

export type PerformanceFilters = { from?: string; to?: string; employee?: number };
