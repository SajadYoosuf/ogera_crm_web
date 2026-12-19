"use client";

/** My claims in three figures, from GET /expenses/summary (the server limits it to the signed-in person). */

import { CircleCheck, CircleX, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import { SummarySkeleton, SummaryTile, SummaryTileButton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { getExpenseSummary, type ExpenseSummary } from "../api/expenses";

const rupees = (value: string) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const claims = (count: number) => `${count} ${count === 1 ? "claim" : "claims"}`;

export function MyExpenseSummary({ reloadKey, pendingActive, onShowPending }: { reloadKey: number; pendingActive: boolean; onShowPending: () => void }) {
  const { token } = useAuth();
  const [data, setData] = useState<ExpenseSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getExpenseSummary(token)
      .then((result) => { if (!cancelled) { setData(result); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  // The list below still works without the figures, so a failure only says so.
  if (!data) return failed ? <p role="alert" className="text-sm text-danger-700">Your totals could not be loaded.</p> : <SummarySkeleton />;

  return (
    <section aria-label="My claims summary" className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <div className="col-span-2 flex md:col-span-1 [&>*]:w-full">
        <SummaryTileButton active={pendingActive} label={`Waiting for review: ${claims(data.pending_count)}, ${rupees(data.pending_amount)}. Show these.`} onClick={onShowPending}>
          <SummaryTile tone="dark" icon={Clock} label="Waiting for review" value={rupees(data.pending_amount)} hint={data.pending_count === 0 ? "Nothing waiting" : claims(data.pending_count)} />
        </SummaryTileButton>
      </div>
      <SummaryTile icon={CircleCheck} label="Approved" value={rupees(data.approved_month_amount)} hint={`${data.approved_month_count} this month`} />
      <SummaryTile icon={CircleX} label="Rejected" value={rupees(data.rejected_month_amount)} hint={`${data.rejected_month_count} this month`} />
    </section>
  );
}
