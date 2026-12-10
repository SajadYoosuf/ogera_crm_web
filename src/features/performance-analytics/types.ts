export type PeriodKey = "today" | "7d" | "30d" | "this_quarter" | "this_year" | "custom";

export type PeriodQuery = { period: PeriodKey; from?: string; to?: string };

export type KpiKind = "count" | "money" | "rate";

/** One number with its comparison. Money arrives as a decimal string, counts as integers, rates as percents. */
export type Metric = {
  label: string;
  value: number | string | null;
  previous: number | string | null;
  /** value - previous; percentage points for rates. Null when either side is empty. */
  delta: number | string | null;
  /** delta as a percent of previous. Null when previous is empty or zero. */
  delta_pct: number | null;
};

export type PeriodBlock = { key: string; date_from: string; date_to: string };

export type TrendPoint = { date: string; total: number; calls: number };
export type MixItem = { type: string; label: string; count: number };

export type MetricKey =
  | "assigned_leads" | "contacted_leads" | "contact_rate" | "converted_leads" | "conversion_rate"
  | "completed_followups" | "sales_count" | "sales_value" | "activities" | "calls" | "connect_rate";

export type Kpis = Record<MetricKey, Metric>;

export type RankedEmployee = {
  employee_id: number;
  name: string;
  role_name: string;
  rank: number;
  sales_value: Metric;
  converted_leads: Metric;
  conversion_rate: Metric;
  completed_followups: Metric;
};

export type OverviewData = {
  period: PeriodBlock;
  previous_period: PeriodBlock;
  kpis: Kpis;
  team_size: number;
  top_performers: RankedEmployee[];
  risers: RankedEmployee[];
  fallers: RankedEmployee[];
  trend: TrendPoint[];
  trend_days_per_point: number;
  activity_mix: MixItem[];
  generated_at: string;
};

export type ScorecardData = {
  period: PeriodBlock;
  previous_period: PeriodBlock;
  employee: { id: number; name: string; role: string; role_name: string };
  kpis: Kpis;
  live: { pending_followups: number; overdue_followups: number };
  activity_mix: MixItem[];
  outcomes: { done: number; not_now: number; no_answer: number; none: number };
  trend: TrendPoint[];
  trend_days_per_point: number;
  /** Null on the "me" card and for non-head viewers: peers' data stays with heads. */
  team: { rank: number | null; size: number; average: Partial<Record<MetricKey, number | string | null>> } | null;
  generated_at: string;
};
