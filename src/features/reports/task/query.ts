/** The Task Report's filters and page live in the URL, so a filtered report survives reload, sharing and Back. */

import { istToday, shiftDate } from "@/components/DatePicker";
import type { TaskReportFilters, TaskState } from "./types";

export const TASK_PAGE_SIZE = 25;
export const TASK_STATES: TaskState[] = ["overdue", "pending", "completed"];
export const TASK_STATE_LABEL: Record<TaskState, string> = { completed: "Completed", overdue: "Overdue", pending: "Pending" };

export type TaskUrlState = TaskReportFilters & { page: number };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Tasks are about the days they fall due, so the default window looks a fortnight ahead as well as a month back. */
export function defaultTaskRange(today: string = istToday()): { from: string; to: string } {
  return { from: shiftDate(today, -29), to: shiftDate(today, 14) };
}

export function parseTaskState(params: URLSearchParams, today?: string): TaskUrlState {
  const fallback = defaultTaskRange(today);
  const from = params.get("from");
  const to = params.get("to");
  const employee = Number(params.get("employee"));
  const page = Math.floor(Number(params.get("page")));
  const status = params.get("status") as TaskState | null;
  const validFrom = from && DATE.test(from) ? from : fallback.from;
  const validTo = to && DATE.test(to) ? to : fallback.to;
  const [start, end] = validFrom <= validTo ? [validFrom, validTo] : [validTo, validFrom];
  return {
    from: start,
    to: end,
    employee: Number.isInteger(employee) && employee > 0 ? employee : undefined,
    status: status && TASK_STATES.includes(status) ? status : undefined,
    page: Number.isFinite(page) && page > 1 ? page : 1,
  };
}

export function serializeTaskState(state: TaskUrlState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.from) params.set("from", state.from);
  if (state.to) params.set("to", state.to);
  if (state.employee != null) params.set("employee", String(state.employee));
  if (state.status) params.set("status", state.status);
  if (state.page > 1) params.set("page", String(state.page));
  return params;
}

export function toTaskFilters(state: TaskUrlState): TaskReportFilters {
  return { from: state.from, to: state.to, employee: state.employee, status: state.status };
}
