/** Pure helpers behind the Compare charts. */

import type { CompareData } from "./types";

/** One colour per chosen person, checked for colour-blind separation on white. */
export const SERIES = ["#0E7A4F", "#2A78D6", "#D9622B", "#7A4FC4"] as const;

export type CompareMetric = CompareData["metrics"][number];

/** A person keeps their colour while others are added or removed; a newcomer takes the lowest free one. */
export function assignSlots(previous: Record<number, number>, ids: number[]): Record<number, number> {
  const next: Record<number, number> = {};
  for (const id of ids) if (id in previous) next[id] = previous[id];
  for (const id of ids) {
    if (id in next) continue;
    const taken = new Set(Object.values(next));
    next[id] = SERIES.findIndex((_, slot) => !taken.has(slot));
  }
  return next;
}

const GROUPS: { title: string; keys: string[] }[] = [
  { title: "Sales and quotes", keys: ["sales_value", "sales_count", "avg_deal", "quotes_sent", "quote_win_rate"] },
  { title: "Leads", keys: ["leads_assigned", "leads_contacted", "contact_rate", "leads_converted", "conversion_rate", "median_response_min"] },
  { title: "Activity and follow-ups", keys: ["activities", "calls", "connect_rate", "followups_completed", "on_time_rate", "overdue"] },
];

/** A chart where nobody has a figure above zero says nothing, so those metrics are only named, not drawn. */
export function groupMetrics(metrics: CompareMetric[]) {
  const hasData = (m: CompareMetric) => Object.values(m.values).some((c) => c.value !== null && Number(c.value) > 0);
  const drawn = metrics.filter(hasData);
  const known = new Set(GROUPS.flatMap((g) => g.keys));
  const groups = [
    ...GROUPS.map((g) => ({ title: g.title, metrics: g.keys.flatMap((k) => drawn.filter((m) => m.key === k)) })),
    { title: "Other", metrics: drawn.filter((m) => !known.has(m.key)) },
  ].filter((g) => g.metrics.length > 0);
  return { groups, empty: metrics.filter((m) => !hasData(m)) };
}
