"use client";

/**
 * The summary strip at the top of the expense approvals page:
 *   Waiting for you: claims to approve, their total and how many people sent them.
 *   Oldest waiting: how long the oldest claim has waited.
 *   Approved this month and Rejected this month (by review date, India time).
 *
 * Figures come from GET /expenses/summary. Choosing "Waiting for you" shows the pending claims.
 */

import { CircleCheck, CircleX, Clock, Inbox } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { SUMMARY_GRID, SummarySkeleton, SummaryTile, cn } from "@/components/ui";
import { getExpenseSummary, type ExpenseSummary } from "../api/expenses";

const rupees = (value: string | number) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;

function waitedFor(iso: string | null, now: number): { text: string; days: number } {
  if (!iso) return { text: "—", days: 0 };
  const hours = Math.max(0, Math.floor((now - Date.parse(iso)) / 3_600_000));
  const days = Math.floor(hours / 24);
  if (days >= 365) { const years = Math.floor(days / 365); return { text: `${years} ${years === 1 ? "year" : "years"}`, days }; }
  if (days >= 60) return { text: `${Math.floor(days / 30)} months`, days };
  if (days >= 1) return { text: `${days} ${days === 1 ? "day" : "days"}`, days };
  return { text: hours < 1 ? "Under an hour" : `${hours} ${hours === 1 ? "hour" : "hours"}`, days: 0 };
}

export function ExpenseSummaryStrip({ reloadKey, pendingActive, onShowPending }: { reloadKey: number; pendingActive: boolean; onShowPending: () => void }) {
  const { token } = useAuth();
  const [data, setData] = useState<ExpenseSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getExpenseSummary(token)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setNow(Date.now());
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "The summary could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [token, reloadKey]);

  if (error && !data) return <p role="alert" className="rounded-card border border-danger-200 bg-danger-50 px-4 py-2.5 text-sm text-danger-700">The expense summary could not be loaded. {error}</p>;
  if (!data) return <SummarySkeleton />;

  const oldest = waitedFor(data.oldest_pending_at, now);
  const late = oldest.days >= 3;

  return (
    <section aria-label="Expense claims summary" className={SUMMARY_GRID}>
      <button
        type="button"
        aria-pressed={pendingActive}
        onClick={onShowPending}
        aria-label={`Waiting for you: ${data.pending_count} claims worth ${rupees(data.pending_amount)}. Show pending claims.`}
        className={cn(
          "flex min-w-0 rounded-card text-left transition-transform focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 [&>*]:w-full",
          pendingActive ? "ring-2 ring-brand-600/60" : "hover:-translate-y-px",
        )}
      >
        <SummaryTile
          tone="dark"
          icon={Inbox} label="Waiting for you"
          value={rupees(data.pending_amount)}
          hint={data.pending_count === 0 ? "Nothing to approve" : `${data.pending_count} ${data.pending_count === 1 ? "claim" : "claims"} from ${data.pending_people} ${data.pending_people === 1 ? "person" : "people"}`}
        />
      </button>
      <SummaryTile
        icon={Clock} label="Oldest waiting"
        tone={late ? "warning" : "default"}
        value={oldest.text}
        valueClassName={late ? "text-warning-600" : undefined}
        hint={data.pending_count === 0 ? "No claims waiting" : late ? "Staff are waiting on this one" : "Within three days"}
      />
      <SummaryTile icon={CircleCheck} label="Approved this month" value={rupees(data.approved_month_amount)} hint={`${data.approved_month_count} ${data.approved_month_count === 1 ? "claim" : "claims"}`} />
      <SummaryTile icon={CircleX} label="Rejected this month" value={rupees(data.rejected_month_amount)} hint={`${data.rejected_month_count} ${data.rejected_month_count === 1 ? "claim" : "claims"}`} />
    </section>
  );
}
