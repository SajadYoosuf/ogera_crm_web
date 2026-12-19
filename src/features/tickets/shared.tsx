"use client";

/** Pieces the ticket list, the ticket page and the new-ticket page all use. */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listAllEmployees, type Employee } from "@/lib/api/employees";
import { parseApiDate } from "@/lib/date-time";
import { isLeadHead } from "@/lib/shared/roles";
import type { TicketPriority, TicketStatus } from "./api/tickets";

export const STATUSES: { value: TicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export const PRIORITIES: { value: TicketPriority; label: string; hint: string }[] = [
  { value: "low", label: "Low", hint: "No hurry" },
  { value: "medium", label: "Medium", hint: "Normal work" },
  { value: "high", label: "High", hint: "Deal with it today" },
  { value: "urgent", label: "Urgent", hint: "Drop other work" },
];

export const CATEGORIES = ["Billing", "Technical", "General", "Site Visit", "Sales", "Other"];

/** The coloured edge that lets a queue be scanned by priority. */
export const PRIORITY_EDGE: Record<TicketPriority, string> = {
  urgent: "bg-danger-600",
  high: "bg-warning-600",
  medium: "bg-brand-300",
  low: "bg-navy-200",
};

const time = (iso: string) => parseApiDate(iso);

export function timeAgo(iso: string) {
  const at = time(iso);
  if (!at) return "";
  const mins = Math.floor((Date.now() - at.getTime()) / 60_000);
  // A date ahead of this clock (imported or mistyped) is shown as a date rather than passed off as new.
  if (mins < -5) return at.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}

export function formatWhen(iso: string) {
  return time(iso)?.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) ?? "";
}

/** People a lead head can hand a ticket to. Everyone else can only take it themselves, so they need no list. */
export function useAgents() {
  const { token, user } = useAuth();
  const canAssign = isLeadHead(user);
  const [agents, setAgents] = useState<Employee[]>([]);

  useEffect(() => {
    if (!token || !canAssign) return;
    let cancelled = false;
    listAllEmployees(token)
      .then(({ employees }) => { if (!cancelled) setAgents(employees.filter((e) => e.is_active !== false)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token, canAssign]);

  return { agents, canAssign, me: user };
}
