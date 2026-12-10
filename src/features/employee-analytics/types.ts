import type { PeriodBlock } from "@/features/performance-analytics/types";

export type { PeriodBlock };

export type Kind = "count" | "money" | "rate" | "minutes";
export type Better = "high" | "low";

export type Metric = {
  label: string; kind: Kind; better: Better;
  value: number | string | null; previous: number | string | null; delta: number | string | null; delta_pct: number | null;
};
export type Cell = Pick<Metric, "value" | "previous" | "delta" | "delta_pct">;

export type FlagTone = "bad" | "warn" | "info" | "good";
export type Flag = { code: string; tone: FlagTone; title: string; detail: string };

export type MetricSpec = { key: string; label: string; kind: Kind; better: Better };

export type TargetProgress = {
  metric: string; target: number | string; achieved: number | string; percent: number | null;
  expected_percent: number; pace: "done" | "ahead" | "on_track" | "behind"; projected: number | string | null;
};

export type DirectoryRow = {
  id: number; name: string; role: string; role_name: string; branch: string | null; manager: string | null;
  metrics: Record<string, Metric>; spark: number[]; last_activity_at: string | null;
  attainment: number | null; flags: Flag[]; attention: number;
};
export type DirectoryData = {
  period: PeriodBlock; previous_period: PeriodBlock; spark_days: number;
  team: { size: number; kpis: Record<string, Metric>; needs_attention: number };
  employees: DirectoryRow[]; metrics: MetricSpec[];
};

export type SummaryData = {
  period: PeriodBlock; previous_period: PeriodBlock;
  employee: { id: number; name: string; email: string; phone: string | null; role: string; role_name: string; branch: string | null; manager: string | null; joined: string | null; last_activity_at: string | null };
  kpis: Record<string, Metric>;
  pulse: number[]; pulse_days: number;
  targets: { month: string; items: TargetProgress[]; attainment: number | null };
  live: { open_leads: number; uncontacted_leads: number; pending_followups: number; overdue_followups: number };
  flags: Flag[];
  team: { size: number; sales_rank: number | null; average: Record<string, number | string | null> } | null;
};

export type MixItem = { type: string; label: string; count: number };
export type DayPoint = { date: string; total: number; calls: number };

export type ActivityData = {
  total: number; by_type: MixItem[]; by_outcome: { done: number; not_now: number; no_answer: number; none: number };
  calls: { total: number; answered: number; with_outcome: number; connect_rate: number | null };
  by_day: DayPoint[]; trend_days_per_point: number; on: { leads: number; contacts: number };
  rhythm: { weekdays: string[]; grid: number[][]; busiest_weekday: string | null; busiest_hour: number | null };
  consistency: { active_days: number; days_in_range: number; percent: number | null; average_per_active_day: number | null };
  followups: { assigned_in_range: number; completed: number; on_time: number; late: number; on_time_rate: number | null; average_hours_late: number | null; pending_now: number; overdue_now: number; reschedules: number };
};

type Bucket = { key: string; label: string; count: number };
export type PipelineData = {
  funnel: Bucket[]; lost_leads: number;
  response: { median_minutes: number | null; average_minutes: number | null; responded: number; waiting: number; distribution: Bucket[] };
  cycle: { converted: number; average_days: number | null; median_days: number | null };
  sources: { source_id: number | null; name: string; leads: number; converted: number; conversion_rate: number | null }[];
  open_leads: { total: number; never_contacted: number; stalled: number; quiet_days: number; by_age: Bucket[]; by_status: { slug: string; label: string; count: number }[] };
  contacts: { total: number; stuck: number; stuck_days: number; stage_moves: number; by_stage: { stage: string; type: string | null; count: number }[]; loss_reasons: { reason: string; label: string; count: number }[] };
};

export type SalesData = {
  totals: { count: number; value: string; average_deal: string | null; discount_percent: number | null; cancelled: number; cancel_rate: number | null };
  by_status: { status: string; count: number; value: string }[];
  series: { date: string; value: string; count: number }[]; series_days_per_point: number;
  collection: { paid: string; outstanding: string; collected_percent: number | null };
  top_products: { name: string; quantity: string; value: string }[];
  quotes: { created: number; sent: number; accepted: number; rejected: number; win_rate: number | null; sent_value: string; accepted_value: string; average_days_to_accept: number | null; open: { count: number; value: string }; expired: number };
};

export type WorkforceData = {
  attendance: { days_present: number; days_elapsed: number; present_percent: number | null; average_check_in: string | null; average_hours: number | null; open_sessions: number; days: { date: string; check_in: string; hours: number | null; open: boolean }[] };
  field: { visits: number; location_pings: number; days_tracked: number };
  expenses: { claims: number; by_status: { status: string; count: number; amount: string }[]; approved_by_category: { category: string; amount: string }[] };
  tickets: { assigned_in_range: number; resolved_in_range: number; open_now: number; sla_breached: number; average_hours_to_resolve: number | null };
};

export type RecordRow = {
  id: number; type: string; title: string; subtitle: string | null; status: string | null; at: string | null; amount: string | null;
  entity_type: string; entity_id: number; parent_id?: number | null;
};
export type RecordsData = { kind: string; label: string; total: number; items: RecordRow[]; skip: number; limit: number };

export type CompareData = {
  period: PeriodBlock; previous_period: PeriodBlock; spark_days: number;
  employees: { id: number; name: string; role_name: string; branch: string | null; spark: number[] }[];
  metrics: { key: string; label: string; kind: Kind; better: Better; best: number | null; values: Record<string, Cell> }[];
};

export type LeaderboardData = {
  period: PeriodBlock; previous_period: PeriodBlock;
  metric: MetricSpec; team_total: string | number | null; metrics: MetricSpec[];
  entries: (Cell & { rank: number | null; id: number; name: string; role_name: string; branch: string | null; share: number | null })[];
};

export type TargetsData = {
  month: string; metrics: { key: string; label: string; kind: Kind }[];
  employees: { id: number; name: string; role_name: string; targets: Record<string, number | string>; progress: TargetProgress[]; attainment: number | null }[];
};
