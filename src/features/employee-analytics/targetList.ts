/** Pure helpers behind the targets screen. */

import type { TargetsData } from "./types";

export type Person = TargetsData["employees"][number];
export type Show = "all" | "unset" | "behind";

export const PAGE_SIZE = 10;

/** Filters read saved targets, not what is being typed, so a row never jumps away mid-edit. */
export function filterPeople(people: Person[], metric: string, query: string, show: Show): Person[] {
  const q = query.trim().toLowerCase();
  return people.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q) && !p.role_name.toLowerCase().includes(q)) return false;
    if (show === "unset") return p.targets[metric] === undefined;
    if (show === "behind") return p.progress.some((x) => x.metric === metric && x.pace === "behind");
    return true;
  });
}

export function pageOf<T>(list: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(pages, Math.max(1, Math.trunc(page) || 1));
  const start = (current - 1) * size;
  return { items: list.slice(start, start + size), page: current, pages, from: list.length ? start + 1 : 0, to: Math.min(list.length, start + size) };
}

/** Team target and achieved for one metric. Added in hundredths so money does not pick up float noise. */
export function metricTotals(people: Person[], metric: string) {
  let target = 0, achieved = 0, count = 0;
  for (const p of people) {
    const entry = p.progress.find((x) => x.metric === metric);
    if (!entry) continue;
    count += 1;
    target += Math.round(Number(entry.target) * 100);
    achieved += Math.round(Number(entry.achieved) * 100);
  }
  return { count, target: target / 100, achieved: achieved / 100, percent: target ? Math.round((achieved * 1000) / target) / 10 : null };
}

/** Digits and at most one decimal point. */
export const cleanAmount = (text: string) => text.replace(/[^\d.]/g, "").replace(/^([^.]*\.)(.*)$/, (_, head: string, tail: string) => head + tail.replace(/\./g, ""));
