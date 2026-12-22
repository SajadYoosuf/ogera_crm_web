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
import { SUMMARY_GRID, Skeleton, SummarySkeleton, SummaryTile, SummaryTileButton, cn } from "@/components/ui";
import { getLeadSummary, type LeadSummary } from "../api/leads";

const n = (value: number) => value.toLocaleString("en-IN");

// Every chip is the same size, so a long label ("Converted this month") wraps instead of stretching its chip.
const CHIP = "flex h-16 w-[108px] shrink-0 snap-start flex-col justify-center gap-0.5 rounded-xl border px-3 text-left leading-tight transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35";

function Chip({ label, value, active, tone = "default", onClick }: {
  label: string; value: string; active?: boolean; tone?: "default" | "dark" | "warning"; onClick?: () => void;
}) {
  const body = (
    <>
      <span className={cn("text-[17px] font-semibold tabular-nums", tone === "warning" ? "text-warning-600" : tone === "dark" && !active ? "text-white" : "text-navy-900")}>{value}</span>
      <span className={cn("line-clamp-2 text-xs", tone === "dark" && !active ? "text-white/80" : "text-navy-600")}>{label}</span>
    </>
  );
  const style = cn(
    CHIP,
    active ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600/30"
      : tone === "dark" ? "border-transparent bg-navy-800"
      : tone === "warning" ? "border-warning-200/80 bg-warning-50/70"
      : "border-navy-200 bg-white",
  );
  return onClick
    ? <button type="button" aria-pressed={!!active} aria-label={`${label}: ${value}. Show ${label.toLowerCase()} leads.`} onClick={onClick} className={style}>{body}</button>
    : <div className={style}>{body}</div>;
}

function ChipsSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden md:hidden" role="status" aria-label="Loading summary">
      {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-[108px] shrink-0 rounded-xl" />)}
    </div>
  );
}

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
  if (!data) return <><ChipsSkeleton /><div className="max-md:hidden"><SummarySkeleton /></div></>;

  const toggle = (next: string) => onStatusChange(status === next ? "" : next);

  return (
    <>
    <section aria-label="Leads summary" className="-mx-4 flex snap-x scroll-pl-4 gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      <Chip label="New, not called" value={n(data.new)} tone="dark" active={status === "new"} onClick={() => toggle("new")} />
      <Chip label="Qualified" value={n(data.qualified)} active={status === "qualified"} onClick={() => toggle("qualified")} />
      <Chip label="Converted this month" value={n(data.converted_month)} active={status === "converted"} onClick={() => toggle("converted")} />
      {showUnassigned
        ? <Chip label="Unassigned" value={n(data.unassigned)} tone={data.unassigned > 0 ? "warning" : "default"} />
        : <Chip label="Lost" value={n(data.lost)} active={status === "lost"} onClick={() => toggle("lost")} />}
    </section>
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
