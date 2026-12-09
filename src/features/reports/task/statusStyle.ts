import type { TaskPriority, TaskState } from "./types";

/** Colours for the three task states, shared by the web badges, the charts and the PDF. */
export const TASK_STYLE: Record<TaskState, { bg: string; text: string; bar: string }> = {
  completed: { bg: "#DCF5E6", text: "#157A44", bar: "#22A862" },
  overdue: { bg: "#FDE2E6", text: "#B4233F", bar: "#F43F5E" },
  pending: { bg: "#FEF0CE", text: "#9A5B05", bar: "#F59E0B" },
};

export const PRIORITY_STYLE: Record<Exclude<TaskPriority, "none">, { bg: string; text: string; label: string }> = {
  high: { bg: "#FDE2E6", text: "#B4233F", label: "High" },
  medium: { bg: "#FEF0CE", text: "#9A5B05", label: "Medium" },
  low: { bg: "#E6EEF9", text: "#2F5F9E", label: "Low" },
};
