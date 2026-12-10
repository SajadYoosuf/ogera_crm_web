import { formatRupees } from "@/lib/shared/format";
import { parseApiDate } from "@/lib/date-time";
import type { Better, Cell, FlagTone, Kind } from "./types";

/** "1 h 15 min", "12 min", "2.5 days". Minutes are how first-response time travels over the API. */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return "under 1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 1440) {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${(minutes / 1440).toFixed(1)} days`;
}

export function formatValue(value: number | string | null | undefined, kind: Kind): string {
  if (value === null || value === undefined) return "—";
  if (kind === "money") return formatRupees(value);
  if (kind === "rate") return `${Number(value).toFixed(1)}%`;
  if (kind === "minutes") return formatMinutes(Number(value));
  return Number(value).toLocaleString("en-IN");
}

export type DeltaView = { text: string; tone: "good" | "bad" | "flat" | "new" };

/**
 * How a change reads. Counts and money show a percent, rates show points, minutes show the gap.
 * Whether up is good depends on the metric: more sales is good, more overdue follow-ups is not.
 */
export function describeDelta(cell: Pick<Cell, "delta" | "delta_pct">, kind: Kind, better: Better): DeltaView | null {
  if (cell.delta === null || cell.delta === undefined) return null;
  const change = Number(cell.delta);
  if (change === 0) return { text: "No change", tone: "flat" };
  const up = change > 0;
  const tone = up === (better === "high") ? "good" : "bad";
  const arrow = up ? "▲" : "▼";
  if (kind === "rate") return { text: `${arrow} ${Math.abs(change).toFixed(1)} pts`, tone };
  if (kind === "minutes") return { text: `${arrow} ${formatMinutes(Math.abs(change))}`, tone };
  if (cell.delta_pct === null) return up && better === "high" ? { text: "New", tone: "new" } : { text: `${arrow} ${formatValue(Math.abs(change), kind)}`, tone };
  return { text: `${arrow} ${Math.abs(cell.delta_pct).toFixed(1)}%`, tone };
}

export const FLAG_STYLE: Record<FlagTone, { bg: string; fg: string; dot: string }> = {
  bad: { bg: "#FDECEC", fg: "#B42323", dot: "#B42323" },
  warn: { bg: "#FFF3E0", fg: "#9A5B00", dot: "#E59A1A" },
  info: { bg: "#EEF4FF", fg: "#1D5BBF", dot: "#1565D8" },
  good: { bg: "#EAF8EF", fg: "#17703F", dot: "#2DB565" },
};

/** "3 h ago", "2 days ago". Empty input reads as never. */
export function timeAgo(value: string | null | undefined, now: Date = new Date()): string {
  const date = parseApiDate(value);
  if (!date) return "never";
  const minutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000));
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / 1440);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** Link for a drill-down row, or null when that kind of record has no page of its own. */
export function recordHref(row: { entity_type: string; entity_id: number; parent_id?: number | null }): string | null {
  if (row.entity_type === "lead") return `/dashboard/leads?lead=${row.entity_id}`;
  if (row.entity_type === "sale") return `/dashboard/sales/${row.entity_id}`;
  if (row.entity_type === "quote" && row.parent_id) return `/dashboard/contacts/${row.parent_id}/quotations/${row.entity_id}`;
  return null;
}
