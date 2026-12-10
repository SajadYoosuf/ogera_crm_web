import { formatRupees } from "@/lib/shared/format";
import type { KpiKind, Metric, MetricKey } from "./types";

export const KPI_KIND: Record<MetricKey, KpiKind> = {
  sales_value: "money",
  sales_count: "count",
  converted_leads: "count",
  conversion_rate: "rate",
  assigned_leads: "count",
  contacted_leads: "count",
  contact_rate: "rate",
  completed_followups: "count",
  activities: "count",
  calls: "count",
  connect_rate: "rate",
};

/** Headline order on the Overview and Scorecard. */
export const KPI_ORDER: MetricKey[] = [
  "sales_value", "sales_count", "converted_leads", "conversion_rate", "assigned_leads",
  "contact_rate", "completed_followups", "activities", "calls", "connect_rate",
];

export function formatValue(value: number | string | null | undefined, kind: KpiKind): string {
  if (value === null || value === undefined) return "—";
  if (kind === "money") return formatRupees(value);
  if (kind === "rate") return `${Number(value).toFixed(1)}%`;
  return Number(value).toLocaleString("en-IN");
}

export type Delta = { text: string; tone: "up" | "down" | "flat" | "new" };

/**
 * How a change reads: counts and money show a percent, rates show percentage points.
 * Every metric here is "higher is better", so up is green and down is red.
 */
export function describeDelta(m: Pick<Metric, "delta" | "delta_pct" | "previous">, kind: KpiKind): Delta | null {
  if (m.delta === null || m.delta === undefined) return null;
  const change = Number(m.delta);
  if (change === 0) return { text: "No change", tone: "flat" };
  const arrow = change > 0 ? "▲" : "▼";
  const tone = change > 0 ? "up" : "down";
  if (kind === "rate") return { text: `${arrow} ${Math.abs(change).toFixed(1)} pts`, tone };
  if (m.delta_pct === null) return { text: change > 0 ? "New" : `${arrow} ${formatValue(Math.abs(change), kind)}`, tone: change > 0 ? "new" : tone };
  return { text: `${arrow} ${Math.abs(m.delta_pct).toFixed(1)}%`, tone };
}
