/**
 * Where each person's day sits on a shared time axis. Times are minutes from local midnight of the chosen
 * date, so a check-out after midnight simply runs past 24 hours.
 */

import type { AttendanceRow } from "@/lib/api/attendance";
import { parseApiDate } from "@/lib/date-time";

export type Day = {
  row: AttendanceRow;
  /** Null when there was no check-in. */
  start: number | null;
  /** Null when there is no end to draw: absent, or a past day left open. */
  end: number | null;
  /** Still out right now, so the bar grows. */
  running: boolean;
  /** A past day with no check-out. */
  unfinished: boolean;
};

export type Axis = { from: number; to: number; ticks: number[] };

const minutesFrom = (value: string | null, date: string) => {
  const at = parseApiDate(value);
  return at ? Math.round((at.getTime() - new Date(`${date}T00:00:00`).getTime()) / 60000) : null;
};

export function toDay(row: AttendanceRow, date: string, today: string, now: number): Day {
  const start = minutesFrom(row.checkin_at, date);
  const open = row.status === "active";
  const running = open && date === today && start !== null;
  const end = running ? Math.max(start, Math.round((now - new Date(`${date}T00:00:00`).getTime()) / 60000)) : minutesFrom(row.checkout_at, date);
  return { row, start, end, running, unfinished: open && !running };
}

/** Earliest check-in first; people who never checked in go last, by name. */
export const byStart = (a: Day, b: Day) =>
  (a.start ?? Infinity) - (b.start ?? Infinity) || a.row.name.localeCompare(b.row.name);

/** At least a normal working day, stretched to whole hours around whatever happened. */
export function axisFor(days: Day[]): Axis {
  const points = days.flatMap((d) => [d.start, d.end]).filter((v): v is number => v !== null);
  const from = Math.floor(Math.min(8 * 60, ...points) / 60) * 60;
  const to = Math.ceil(Math.max(19 * 60, ...points) / 60) * 60;
  const step = Math.max(1, Math.ceil((to - from) / 60 / 8)) * 60;
  const ticks: number[] = [];
  for (let t = from; t <= to; t += step) ticks.push(t);
  return { from, to, ticks };
}

export const percent = (minutes: number, axis: Axis) => ((minutes - axis.from) / (axis.to - axis.from)) * 100;

export function hourLabel(minutes: number) {
  const hour = (((minutes / 60) % 24) + 24) % 24;
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

export function clock(value: string | null) {
  const at = parseApiDate(value);
  return at ? at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—";
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
