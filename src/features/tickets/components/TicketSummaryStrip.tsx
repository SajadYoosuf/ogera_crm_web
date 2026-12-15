"use client";

/**
 * The summary strip on the Support page: open, in progress, waiting on the customer, and past the SLA.
 * Figures come from GET /tickets/stats. Choosing Open, In progress or Waiting filters the inbox to it.
 */

import { AlarmClock, Inbox, Loader, MessageSquareMore } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";
import { SUMMARY_GRID, SummarySkeleton, SummaryTile, cn } from "@/components/ui";
import { getTicketStats, type TicketStatsResponse, type TicketStatus } from "../api/tickets";

function TileButton({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex min-w-0 rounded-card text-left transition-transform focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 [&>*]:w-full",
        active ? "ring-2 ring-brand-600/60" : "hover:-translate-y-px motion-reduce:hover:translate-y-0",
      )}
    >
      {children}
    </button>
  );
}

export function TicketSummaryStrip({ reloadKey, status, onStatusChange }: { reloadKey: number; status: TicketStatus | ""; onStatusChange: (status: TicketStatus | "") => void }) {
  const { token } = useAuth();
  const [stats, setStats] = useState<TicketStatsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getTicketStats(token)
      .then((result) => { if (!cancelled) { setStats(result); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  // The inbox works without the strip, so a failed load just leaves it out.
  if (failed && !stats) return null;
  if (!stats) return <SummarySkeleton />;

  const toggle = (next: TicketStatus) => onStatusChange(status === next ? "" : next);
  const n = (value: number) => value.toLocaleString("en-IN");

  return (
    <section aria-label="Ticket summary" className={SUMMARY_GRID}>
      <TileButton active={status === "open"} label={`Open: ${stats.open} tickets nobody has started. Show open tickets.`} onClick={() => toggle("open")}>
        <SummaryTile tone="dark" icon={Inbox} label="Open" value={n(stats.open)} hint={stats.open === 0 ? "Inbox is clear" : "Not started yet"} />
      </TileButton>
      <TileButton active={status === "in_progress"} label={`In progress: ${stats.in_progress} tickets. Show them.`} onClick={() => toggle("in_progress")}>
        <SummaryTile icon={Loader} label="In progress" value={n(stats.in_progress)} hint="Someone is working on it" />
      </TileButton>
      <TileButton active={status === "pending"} label={`Pending: ${stats.pending} tickets waiting on the customer. Show them.`} onClick={() => toggle("pending")}>
        <SummaryTile icon={MessageSquareMore} label="Pending" value={n(stats.pending)} hint="Waiting on the customer" />
      </TileButton>
      <SummaryTile
        icon={AlarmClock}
        tone={stats.overdue > 0 ? "warning" : "default"}
        label="Past due"
        value={n(stats.overdue)}
        valueClassName={stats.overdue > 0 ? "text-warning-600" : undefined}
        hint={stats.overdue > 0 ? "Past the response time" : "All within time"}
      />
    </section>
  );
}
