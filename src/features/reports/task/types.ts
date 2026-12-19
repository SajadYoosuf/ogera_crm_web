/** Shapes returned by GET /reports/tasks (routes/reports.py, services/task_report_service.py). */

export type TaskState = "completed" | "overdue" | "pending";
export type TaskPriority = "high" | "medium" | "low" | "none";

/** One follow-up task on a lead or a contact. Timestamps are UTC ISO strings. */
export type TaskReportRow = {
  id: number;
  title: string;
  /** Raw activity type, e.g. "phone_call"; "followup" when none was set. */
  type: string;
  type_label: string;
  priority: TaskPriority;
  /** The lead or contact the task is about. */
  party_name: string;
  /** "lead" = not converted yet, otherwise the contact type. */
  party_type: string;
  assigned_to: number | null;
  assigned_name: string | null;
  status: TaskState;
  due_at: string | null;
  /** When the closing activity was logged; null for open tasks (and for completed ones with no log). */
  completed_at: string | null;
  /** Only for completed tasks that have both a due time and a completion time. */
  timing: "on_time" | "late" | null;
  late_hours: number | null;
  days_overdue: number | null;
  created_at: string | null;
};

export type TaskGroup = {
  key: string | number | null;
  label: string;
  total: number;
  completed: number;
  overdue: number;
  pending: number;
  completion_rate: number | null;
};

export type TaskReportSummary = {
  total: number;
  completed: number;
  overdue: number;
  pending: number;
  completion_rate: number | null;
  on_time: number;
  late: number;
  on_time_rate: number | null;
  high_priority_open: number;
  by_type: TaskGroup[];
  by_employee: TaskGroup[];
};

export type TaskReportResponse = {
  summary: TaskReportSummary;
  items: TaskReportRow[];
  total: number;
  skip: number;
  limit: number;
  generated_at: string;
};

export type TaskReportFilters = {
  from?: string;
  to?: string;
  employee?: number;
  status?: TaskState;
};
