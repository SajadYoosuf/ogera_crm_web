import type { TicketPriority, TicketStatus } from "../api/tickets";

// ── Status pill ───────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<TicketStatus, { label: string; bg: string; text: string }> = {
  open:        { label: "Open",        bg: "#EEF4FF", text: "#1D5BBF" },
  in_progress: { label: "In Progress", bg: "#FFF7E6", text: "#B45309" },
  pending:     { label: "Pending",     bg: "#F3F4F6", text: "#6B7280" },
  resolved:    { label: "Resolved",    bg: "#ECFDF5", text: "#047857" },
  closed:      { label: "Closed",      bg: "#F1F5F9", text: "#475569" },
};

export function TicketStatusPill({ status }: { status: TicketStatus }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, bg: "#F3F4F6", text: "#6B7280" };
  return (
    <span
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
      className="inline-flex items-center rounded-[6px] px-2.5 py-[3px] text-xs font-semibold"
    >
      {cfg.label}
    </span>
  );
}

// ── Priority pill ─────────────────────────────────────────────────────────────

const PRIORITY_CONFIG: Record<TicketPriority, { label: string; bg: string; text: string }> = {
  urgent: { label: "Urgent", bg: "#FEE2E2", text: "#B91C1C" },
  high:   { label: "High",   bg: "#FEF3C7", text: "#D97706" },
  medium: { label: "Medium", bg: "#FEFCE8", text: "#A16207" },
  low:    { label: "Low",    bg: "#F3F4F6", text: "#6B7280" },
};

export function TicketPriorityPill({ priority }: { priority: TicketPriority }) {
  const cfg = PRIORITY_CONFIG[priority] ?? { label: priority, bg: "#F3F4F6", text: "#6B7280" };
  return (
    <span
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
      className="inline-flex items-center rounded-[6px] px-2.5 py-[3px] text-xs font-semibold"
    >
      {cfg.label}
    </span>
  );
}

// ── SLA breach dot ────────────────────────────────────────────────────────────

export function SlaBreachDot() {
  return (
    <span
      aria-label="SLA breached"
      title="SLA breached"
      className="inline-block h-2 w-2 rounded-full bg-red-500"
    />
  );
}
