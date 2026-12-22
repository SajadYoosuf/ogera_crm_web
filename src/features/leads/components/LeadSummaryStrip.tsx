"use client";

/**
 * The Leads summary strip: what needs a call, what is moving, what converted this month, and (for heads)
 * open leads nobody owns. Choosing a status tile filters the list to that status; choosing it again clears it.
 * Figures come from GET /leads/summary, with the same visibility as the list.
 *
 * On a phone the four tiles would fill half the screen before the first lead, so there they are a single row of
 * small chips you can swipe; the full tiles show from the md breakpoint up.
 */

import { BadgeCheck, PhoneCall, Sparkles, UserRoundX, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { SUMMARY_GRID, SummaryChip, SummaryChipRow, SummaryChipsSkeleton, SummarySkeleton, SummaryTile, SummaryTileButton, cn } from "@/components/ui";
import { getLeadSummary, type LeadSummary } from "../api/leads";

const n = (value: number) => value.toLocaleString("en-IN");

export function LeadSummaryStrip({ reloadKey, status, onStatusChange, showUnassigned }: {
  reloadKey: number;
  status: string;
  onStatusChange: (status: string) => void;
  /** Heads see "Unassigned"; staff, who only see their own leads, see "Lost" instead. */
  showUnassigned: boolean;
}) {
  const { token } = useAuth();
  const [data, setData] = useState<LeadSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getLeadSummary(token)
      .then((result) => { if (!cancelled) { setData(result); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  if (failed && !data) return null;
  if (!data) return <><SummaryChipsSkeleton /><div className="max-md:hidden"><SummarySkeleton /></div></>;

  const toggle = (next: string) => onStatusChange(status === next ? "" : next);

  return (
    <>
    <SummaryChipRow label="Leads summary">
      <SummaryChip label="New, not called" value={n(data.new)} tone="dark" active={status === "new"} ariaLabel={`New, not called: ${n(data.new)}. Show new leads.`} onClick={() => toggle("new")} />
      <SummaryChip label="Qualified" value={n(data.qualified)} active={status === "qualified"} ariaLabel={`Qualified: ${n(data.qualified)}. Show qualified leads.`} onClick={() => toggle("qualified")} />
      <SummaryChip label="Converted this month" value={n(data.converted_month)} active={status === "converted"} ariaLabel={`Converted this month: ${n(data.converted_month)}. Show converted leads.`} onClick={() => toggle("converted")} />
      {showUnassigned
        ? <SummaryChip label="Unassigned" value={n(data.unassigned)} tone={data.unassigned > 0 ? "warning" : "default"} />
        : <SummaryChip label="Lost" value={n(data.lost)} active={status === "lost"} ariaLabel={`Lost: ${n(data.lost)}. Show lost leads.`} onClick={() => toggle("lost")} />}
    </SummaryChipRow>
    <section aria-label="Leads summary" className={cn(SUMMARY_GRID, "max-md:hidden")}>
      <SummaryTileButton active={status === "new"} label={`New, not called yet: ${data.new} leads. Show new leads.`} onClick={() => toggle("new")}>
        <SummaryTile tone="dark" icon={PhoneCall} label="New, not called yet" value={n(data.new)} hint={data.new_stale > 0 ? `${n(data.new_stale)} waiting over 2 days` : "None waiting long"} />
      </SummaryTileButton>
      <SummaryTileButton active={status === "qualified"} label={`Qualified: ${data.qualified} leads. Show qualified leads.`} onClick={() => toggle("qualified")}>
        <SummaryTile icon={Sparkles} label="Qualified" value={n(data.qualified)} hint={`${n(data.contacted)} more contacted`} />
      </SummaryTileButton>
      <SummaryTileButton active={status === "converted"} label={`Converted this month: ${data.converted_month}. Show converted leads.`} onClick={() => toggle("converted")}>
        <SummaryTile icon={BadgeCheck} label="Converted this month" value={n(data.converted_month)} hint={`${n(data.created_month)} new ${data.created_month === 1 ? "lead" : "leads"} this month`} />
      </SummaryTileButton>
      {showUnassigned ? (
        <SummaryTile
          icon={UserRoundX}
          tone={data.unassigned > 0 ? "warning" : "default"}
          label="Unassigned"
          value={n(data.unassigned)}
          valueClassName={data.unassigned > 0 ? "text-warning-600" : undefined}
          hint={data.unassigned > 0 ? "Open leads with no owner" : "Every open lead has an owner"}
        />
      ) : (
        <SummaryTileButton active={status === "lost"} label={`Lost: ${data.lost} leads. Show lost leads.`} onClick={() => toggle("lost")}>
          <SummaryTile icon={XCircle} label="Lost" value={n(data.lost)} hint="Closed without a sale" />
        </SummaryTileButton>
      )}
    </section>
    </>
  );
}
