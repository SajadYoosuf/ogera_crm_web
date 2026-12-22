"use client";

/**
 * The Deals summary strip: what the open pipeline is worth, what was won this month, which deals have not
 * moved for two weeks, and won deals still waiting for their sale. "Stuck" and "Sale pending" are filters:
 * choosing one shows only those deals on the board; choosing it again shows them all.
 * Figures follow the board's tab and filters, since they are worked out from the deals on the board.
 */

import { Hourglass, ReceiptText, Trophy, Wallet } from "lucide-react";
import { SUMMARY_GRID, SummaryChip, SummaryChipRow, SummaryChipsSkeleton, SummarySkeleton, SummaryTile, SummaryTileButton, cn } from "@/components/ui";
import { formatRupeesShort } from "@/lib/shared/format";
import { STUCK_DAYS, type DealFocus, type DealSummary } from "../dealStages";

const n = (value: number) => value.toLocaleString("en-IN");
const money = (cents: number) => formatRupeesShort(cents / 100);
const deals = (count: number) => `${n(count)} ${count === 1 ? "deal" : "deals"}`;

export function DealSummaryStrip({ summary, focus, onFocusChange }: {
  /** Null while the board's first load is still on its way. */
  summary: DealSummary | null;
  focus: DealFocus;
  onFocusChange: (focus: DealFocus) => void;
}) {
  if (!summary) return <><SummaryChipsSkeleton /><div className="max-md:hidden"><SummarySkeleton /></div></>;
  const toggle = (next: Exclude<DealFocus, null>) => onFocusChange(focus === next ? null : next);
  const { stuckCount, salePendingCount } = summary;

  return (
    <>
    {/* Phone: one swipe row. Stuck and Sale pending still filter the board. */}
    <SummaryChipRow label="Deals summary">
      <SummaryChip tone="dark" label="Open pipeline" value={money(summary.openCents)} />
      <SummaryChip label="Won this month" value={money(summary.wonMonthCents)} />
      <SummaryChip
        label={`Stuck ${STUCK_DAYS}+ days`} value={n(stuckCount)} tone={stuckCount > 0 ? "warning" : "default"} active={focus === "stuck"}
        ariaLabel={`Stuck ${STUCK_DAYS} days or more: ${stuckCount}. ${focus === "stuck" ? "Show all deals." : "Show only stuck deals."}`} onClick={() => toggle("stuck")}
      />
      <SummaryChip
        label="Sale pending" value={n(salePendingCount)} tone={salePendingCount > 0 ? "warning" : "default"} active={focus === "salePending"}
        ariaLabel={`Won, sale not created: ${salePendingCount}. ${focus === "salePending" ? "Show all deals." : "Show only these deals."}`} onClick={() => toggle("salePending")}
      />
    </SummaryChipRow>
    <section aria-label="Deals summary" className={cn(SUMMARY_GRID, "max-md:hidden")}>
      <SummaryTile tone="dark" icon={Wallet} label="Open pipeline" value={money(summary.openCents)} hint={`Across ${deals(summary.openCount)} still being worked`} />
      <SummaryTile
        icon={Trophy}
        label="Won this month"
        value={money(summary.wonMonthCents)}
        hint={summary.wonMonthCount > 0 ? `${deals(summary.wonMonthCount)} closed won` : "No deals won yet this month"}
      />
      <SummaryTileButton active={focus === "stuck"} label={`Stuck ${STUCK_DAYS} days or more: ${stuckCount}. ${focus === "stuck" ? "Show all deals." : "Show only stuck deals."}`} onClick={() => toggle("stuck")}>
        <SummaryTile
          icon={Hourglass}
          tone={stuckCount > 0 ? "warning" : "default"}
          label={`Stuck ${STUCK_DAYS}+ days`}
          value={n(stuckCount)}
          valueClassName={stuckCount > 0 ? "text-warning-600" : undefined}
          hint={stuckCount > 0 ? `${money(summary.stuckCents)} not moving` : "Every open deal moved lately"}
        />
      </SummaryTileButton>
      <SummaryTileButton active={focus === "salePending"} label={`Won, sale not created: ${salePendingCount}. ${focus === "salePending" ? "Show all deals." : "Show only these deals."}`} onClick={() => toggle("salePending")}>
        <SummaryTile
          icon={ReceiptText}
          tone={salePendingCount > 0 ? "warning" : "default"}
          label="Sale pending"
          value={n(salePendingCount)}
          valueClassName={salePendingCount > 0 ? "text-warning-600" : undefined}
          hint={salePendingCount > 0 ? "Won, sale not created yet" : "Every won deal has its sale"}
        />
      </SummaryTileButton>
    </section>
    </>
  );
}
