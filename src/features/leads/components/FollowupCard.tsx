"use client";

/**
 * FollowupCard and helpers shared by the lead detail (Follow-ups tab) and the Tasks page.
 *
 * Status labels come from Settings (enum category task_status) and colours from the
 * follow-up settings; the stored values (todo, inprogress, completed) never change.
 */

import type { ReactNode } from "react";
import type { Interaction } from "@/lib/api/interactions";
import { staticOptions, useEnumOptions } from "@/hooks/useEnumOptions";
import { useFollowupSettings } from "@/features/settings/hooks/useFollowupSettings";
import type { StatusColor } from "@/features/settings/api/followupSettings";

/** API times without an offset are UTC. */
export function parseIso(iso: string): Date {
  return new Date(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : iso + "Z");
}

export function formatDateTime(iso: string): string {
  return parseIso(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function formatDate(iso: string): string {
  return parseIso(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatTime(iso: string): string {
  return parseIso(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function typeLabel(activityType: string, customLabel?: string | null, labelOf?: (v: string) => string): string {
  if (activityType === "other" && customLabel) return customLabel;
  if (labelOf) return labelOf(activityType);
  return activityType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** "45m overdue", "3h overdue", "2d overdue". */
export function overdueText(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, minutes)}m overdue`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h overdue`;
  return `${Math.floor(minutes / (60 * 24))}d overdue`;
}

/** Minutes overdue, from the API when present, else derived from the due time. */
export function overdueMinutes(t: Interaction): number {
  if (t.status === "completed" || !t.due_at) return 0;
  if (typeof t.overdue_minutes === "number") return t.overdue_minutes;
  return Math.max(0, Math.floor((Date.now() - parseIso(t.due_at).getTime()) / 60000));
}

export const PRIORITY_BADGE: Record<string, string> = {
  high: "bg-danger-50 text-danger-600",
  medium: "bg-warning-50 text-warning-600",
  low: "bg-success-50 text-success-600",
};

export const COLOR_BADGE: Record<StatusColor, string> = {
  gray: "bg-navy-100 text-navy-600",
  blue: "bg-info-50 text-info-600",
  teal: "bg-brand-50 text-brand-700",
  green: "bg-success-50 text-success-600",
  amber: "bg-warning-50 text-warning-600",
  red: "bg-danger-50 text-danger-600",
  purple: "bg-purple-50 text-purple-700",
};

export const TASK_STATUS_FALLBACK = staticOptions([
  { value: "todo", label: "To do" },
  { value: "inprogress", label: "In progress" },
  { value: "completed", label: "Completed" },
]);

const PRIORITY_FALLBACK = staticOptions([
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
]);

/** Status label and badge classes as configured in Settings. */
export function useTaskStatusStyle() {
  const { labelOf } = useEnumOptions("task_status", TASK_STATUS_FALLBACK);
  const { settings } = useFollowupSettings();
  return (status: string) => ({
    label: labelOf(status),
    className: COLOR_BADGE[settings.status_colors[status as keyof typeof settings.status_colors] ?? "gray"] ?? COLOR_BADGE.gray,
  });
}

export function FollowupCard({ task: t, heading, onOpen, compact = false, children }: {
  task: Interaction;
  /** Shown above the title (the lead's name on the Tasks page). */
  heading?: ReactNode;
  /** Makes the card body a button, e.g. to open the lead. */
  onOpen?: () => void;
  /** Only the type, title, assignee and due date and time. */
  compact?: boolean;
  children?: ReactNode;
}) {
  const statusStyle = useTaskStatusStyle()(t.status);
  const { labelOf: priorityLabel } = useEnumOptions("task_priority", PRIORITY_FALLBACK);
  const { labelOf: activityLabel } = useEnumOptions("activity_type");
  const minutes = overdueMinutes(t);

  if (compact) {
    return (
      <li className="rounded-card border border-navy-100 bg-navy-50/60 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{typeLabel(t.activity_type, t.custom_label, activityLabel)}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusStyle.className}`}>{statusStyle.label}</span>
          {t.title && <p className="text-sm font-semibold text-navy-900">{t.title}</p>}
        </div>
        {t.notes && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-navy-700">{t.notes}</p>}
        <p className="mt-1.5 text-xs text-navy-500">
          {t.assigned_to_name ?? "Unassigned"}
          {t.due_at && ` · Due ${formatDate(t.due_at)}, ${formatTime(t.due_at)}`}
        </p>
        {children}
      </li>
    );
  }
  const isOverdue = minutes > 0;
  const actual = t.status === "completed" && t.actual_activity_type && t.actual_activity_type !== t.activity_type
    ? typeLabel(t.actual_activity_type, t.actual_custom_label, activityLabel)
    : null;

  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        {heading}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{typeLabel(t.activity_type, t.custom_label, activityLabel)}</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRIORITY_BADGE[t.priority] ?? ""}`}>{priorityLabel(t.priority)} priority</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusStyle.className}`}>{statusStyle.label}</span>
          {actual && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">Done via {actual}</span>}
        </div>
        {t.title && <p className="mt-1.5 text-sm font-semibold text-navy-900">{t.title}</p>}
        {t.notes && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-navy-700">{t.notes}</p>}
      </div>
      {t.due_at && (
        <div className="shrink-0 text-right text-xs">
          <p className={isOverdue ? "font-semibold text-danger-600" : "text-navy-700"}>
            {isOverdue ? overdueText(minutes) : `Due ${formatDate(t.due_at)}`}
          </p>
          <p className="text-navy-400">{isOverdue ? `${formatDate(t.due_at)}, ${formatTime(t.due_at)}` : formatTime(t.due_at)}</p>
          {t.completed_at && <p className="mt-0.5 text-navy-400">Done {formatDateTime(t.completed_at)}</p>}
        </div>
      )}
    </div>
  );

  return (
    <li className={`rounded-card border bg-navy-50/60 p-4 ${isOverdue ? "border-danger-200" : "border-navy-100"}`}>
      {onOpen ? (
        <button type="button" onClick={onOpen} className="block w-full rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35">
          {body}
        </button>
      ) : body}
      <p className="mt-2 text-xs text-navy-400">
        {t.assigned_to_name ? `Assigned to ${t.assigned_to_name}` : "Unassigned"}
        {t.created_by_name ? ` · Created by ${t.created_by_name}` : ""}
      </p>
      {children}
    </li>
  );
}
