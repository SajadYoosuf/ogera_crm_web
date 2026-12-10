/** Pure helpers behind the team screen. */

import type { DirectoryRow, Flag } from "./types";

export const needsAttention = (f: Flag) => f.tone === "bad" || f.tone === "warn";

/** What a group of people has in common, worded without anyone's own number in it. */
const GROUP_LABEL: Record<string, string> = {
  no_activity: "Never logged an activity", quiet: "Gone quiet", overdue: "Overdue follow-ups", cold_leads: "Leads never contacted",
  slow_response: "Slow first response", activity_drop: "Activity dropped", low_conversion: "Low conversion",
  reschedules: "Follow-ups keep moving", target_behind: "Behind on target",
};

export type FocusGroup = { code: string; label: string; count: number; urgent: boolean };

/** Problems shared across the team: urgent ones first, then the most widespread. */
export function focusGroups(rows: DirectoryRow[]): FocusGroup[] {
  const groups = new Map<string, FocusGroup>();
  for (const row of rows) {
    for (const f of row.flags.filter(needsAttention)) {
      const g = groups.get(f.code) ?? { code: f.code, label: GROUP_LABEL[f.code] ?? f.title, count: 0, urgent: false };
      g.count += 1;
      g.urgent ||= f.tone === "bad";
      groups.set(f.code, g);
    }
  }
  return [...groups.values()].sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.count - a.count || a.label.localeCompare(b.label));
}

const salesOf = (r: DirectoryRow) => Number(r.metrics.sales_value?.value ?? 0);

/** People with sales, biggest first, plus how many sold nothing. */
export function sellers(rows: DirectoryRow[], limit = 5) {
  const sold = rows.filter((r) => salesOf(r) > 0).sort((a, b) => salesOf(b) - salesOf(a) || a.name.localeCompare(b.name));
  return { top: sold.slice(0, limit), max: sold.length ? salesOf(sold[0]) : 0, others: sold.length - Math.min(limit, sold.length), none: rows.length - sold.length };
}
