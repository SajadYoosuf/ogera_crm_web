"use client";

/**
 * The Contacts summary strip: contacts moving through the pipeline, deals won this month, contacts added
 * this month, and (for heads) contacts nobody owns, or for staff the ones not worked yet.
 * Figures come from GET /contacts/summary, with the same visibility as the list. The pipeline itself
 * lives on the Deals board, which the first tile opens.
 */

import { Handshake, Trophy, UserPlus, UserRoundX, Hourglass } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { SUMMARY_GRID, SummaryChip, SummaryChipRow, SummaryChipsSkeleton, SummarySkeleton, SummaryTile, cn } from "@/components/ui";
import { getContactSummary, type ContactSummary } from "../api/contacts";

const n = (value: number) => value.toLocaleString("en-IN");

export function ContactSummaryStrip({ reloadKey, showUnassigned }: { reloadKey: number; showUnassigned: boolean }) {
  const { token } = useAuth();
  const [data, setData] = useState<ContactSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getContactSummary(token)
      .then((result) => { if (!cancelled) { setData(result); setFailed(false); } })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [token, reloadKey]);

  if (failed && !data) return null;
  if (!data) return <><SummaryChipsSkeleton /><div className="max-md:hidden"><SummarySkeleton /></div></>;

  return (
    <>
    <SummaryChipRow label="Contacts summary">
      <SummaryChip href="/dashboard/pipeline" tone="dark" label="In the pipeline" value={n(data.in_pipeline)} ariaLabel={`In the pipeline: ${n(data.in_pipeline)} contacts. Open the Deals board.`} />
      <SummaryChip label="Won this month" value={n(data.won_month)} />
      <SummaryChip label="Added this month" value={n(data.added_month)} />
      {showUnassigned
        ? <SummaryChip label="Unassigned" value={n(data.unassigned)} tone={data.unassigned > 0 ? "warning" : "default"} />
        : <SummaryChip label="Not started" value={n(data.not_started)} />}
    </SummaryChipRow>
    <section aria-label="Contacts summary" className={cn(SUMMARY_GRID, "max-md:hidden")}>
      <Link
        href="/dashboard/pipeline"
        aria-label={`In the pipeline: ${data.in_pipeline} contacts. Open the Deals board.`}
        className="flex min-w-0 rounded-card transition-transform hover:-translate-y-px focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 motion-reduce:hover:translate-y-0 [&>*]:w-full"
      >
        <SummaryTile tone="dark" icon={Handshake} label="In the pipeline" value={n(data.in_pipeline)} hint={`${n(data.negotiating)} negotiating or quoted`} />
      </Link>
      <SummaryTile icon={Trophy} label="Won this month" value={n(data.won_month)} hint="Moved to Won" />
      <SummaryTile icon={UserPlus} label="Added this month" value={n(data.added_month)} hint={`${n(data.total)} contacts in all`} />
      {showUnassigned ? (
        <SummaryTile
          icon={UserRoundX}
          tone={data.unassigned > 0 ? "warning" : "default"}
          label="Unassigned"
          value={n(data.unassigned)}
          valueClassName={data.unassigned > 0 ? "text-warning-600" : undefined}
          hint={data.unassigned > 0 ? "Nobody owns these yet" : "Every contact has an owner"}
        />
      ) : (
        <SummaryTile icon={Hourglass} label="Not started" value={n(data.not_started)} hint="No stage beyond New lead" />
      )}
    </section>
    </>
  );
}
