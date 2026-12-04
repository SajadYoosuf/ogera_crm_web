/** Period keys sent to the backend for the performance endpoint (B1 / Phase 1 uses today|7d|30d). */
export type PerformancePeriodKey = "today" | "7d" | "30d";

export type EmployeeRow = {
  employee_id: number;
  name: string;
  role: string;
  role_name: string;
  converted: number;
  calls: number;
  activities: number;
  overdue: number;
};

export type PerformanceData = {
  period: { key: PerformancePeriodKey; date_from: string; date_to: string };
  employee: {
    kpis: {
      conversions: number;
      calls: number;
      connect_rate: number | null;
      overdue_followups: number;
    };
    /** Null for non-head roles — only admin/manager see the full team. */
    team: EmployeeRow[] | null;
    activity_breakdown: { type: string; label: string; count: number }[];
    calls_dialled: number;
    calls_connected: number;
  };
  business: {
    kpis: {
      new_leads: number;
      converted: number;
      conversion_rate: number | null;
      total_contacts: number;
    };
    funnel: { slug: string; name: string; count: number }[];
    sources: { source_id: number | null; name: string; count: number; converted: number }[];
    pipelines: {
      type: string;
      total: number;
      stages: { id: number; name: string; count: number }[];
    }[];
    trend: { date: string; total: number; calls: number }[];
    trend_days_per_point: number;
  };
};
