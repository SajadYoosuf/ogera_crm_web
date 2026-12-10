import { StatusPill, type StatusTone } from "@/components/ui";
import type { TicketPriority, TicketStatus } from "../api/tickets";

// Ticket states use the shared status tones (see StatusPill), so a ticket reads the same as a lead or a sale:
// new work is info, in progress is warning, done is success, waiting and closed are neutral.

const STATUS_CONFIG: Record<TicketStatus, { label: string; tone: StatusTone }> = {
  open:        { label: "Open",        tone: "info" },
  in_progress: { label: "In progress", tone: "warning" },
  pending:     { label: "Pending",     tone: "neutral" },
  resolved:    { label: "Resolved",    tone: "success" },
  closed:      { label: "Closed",      tone: "neutral" },
};

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, tone: "neutral" as const };
  return <StatusPill tone={cfg.tone} dot={status !== "closed"}>{cfg.label}</StatusPill>;
}

const PRIORITY_CONFIG: Record<TicketPriority, { label: string; tone: StatusTone }> = {
  urgent: { label: "Urgent", tone: "danger" },
  high:   { label: "High",   tone: "warning" },
  medium: { label: "Medium", tone: "info" },
  low:    { label: "Low",    tone: "neutral" },
};

export function TicketPriorityPill({ priority }: { priority: TicketPriority }) {
  const cfg = PRIORITY_CONFIG[priority] ?? { label: priority, tone: "neutral" as const };
  return <StatusPill tone={cfg.tone} dot={false}>{cfg.label}</StatusPill>;
}

export function SlaBreachDot() {
  return <span role="img" aria-label="SLA breached" title="SLA breached" className="inline-block size-2 shrink-0 rounded-full bg-danger-600" />;
}
