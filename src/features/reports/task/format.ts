/** Display helpers for the Task Report. */

import { formatDateTime } from "../format";
import type { TaskReportRow } from "./types";

const PARTY: Record<string, string> = { lead: "Lead", consumer: "Customer", partner: "Partner", dealer: "Dealer", contact: "Contact" };
export const partyLabel = (type: string) => PARTY[type] ?? type;

/** "3 h late", "2 d late"; "On time" when done by the due time. Empty when it cannot be judged. */
export function timingText(row: TaskReportRow): string | null {
  if (row.timing === "on_time") return "On time";
  if (row.timing !== "late" || row.late_hours == null) return null;
  const hours = row.late_hours;
  if (hours < 1) return "< 1 h late";
  if (hours < 48) return `${Math.round(hours)} h late`;
  return `${Math.round(hours / 24)} d late`;
}

/** What to show under the due date: how overdue it is, or when it was finished. */
export function stateNote(row: TaskReportRow, now: Date): string | null {
  if (row.status === "overdue" && row.days_overdue != null) return row.days_overdue < 1 ? "Overdue today" : `${row.days_overdue} d overdue`;
  if (row.status === "completed" && row.completed_at) return `Done ${formatDateTime(row.completed_at, now)}`;
  return null;
}
