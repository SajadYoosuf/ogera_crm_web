"use client";

import { memo } from "react";
import { useDroppable } from "@dnd-kit/core";
import PipelineCard from "./PipelineCard";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";
import { centsToRupees, sumProductCents, type ProductSummaryMap } from "@/features/contacts/hooks/usePipelineProductTotals";
import { formatRupees } from "@/lib/shared/format";

interface Props {
  stage: PipelineStageItem;
  contacts: PipelineContact[];
  productTotals: ProductSummaryMap;
  onCardClick?: (contact: PipelineContact) => void;
  /** Set on stage columns only; the unassigned column leaves it out, so it does not accept drops. */
  onDropContact?: (contactId: number, stage: PipelineStageItem) => void; // marks the column as a drop target
}

const TERMINAL_SLUGS = new Set(["won", "lost", "inactive", "inactive_dealer"]);
// Won reads green, lost and inactive read grey, so the end of the board is clear at a glance.
const ACCENT = (slug: string) => (slug === "won" ? "bg-brand-gradient" : TERMINAL_SLUGS.has(slug) ? "bg-navy-300" : "bg-navy-200");

function PipelineColumn({ stage, contacts, productTotals, onCardClick, onDropContact }: Props) {
  const neededCents = sumProductCents(contacts, productTotals);
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, disabled: !onDropContact });
  const isDropTarget = isOver;

  return (
    <section
      ref={setNodeRef}
      aria-label={`${stage.label}, ${contacts.length} contacts, needed ${formatRupees(centsToRupees(neededCents))}`}
      className={`flex h-full w-[78vw] max-w-[288px] shrink-0 snap-start flex-col overflow-hidden rounded-card border bg-navy-50/80 transition-[box-shadow,border-color] sm:w-[260px] ${isDropTarget ? "border-brand-500 ring-[3px] ring-brand-600/25" : "border-navy-200/70"}`}
    >
      <span aria-hidden="true" className={`h-1 shrink-0 ${ACCENT(stage.slug)}`} />
      {/* Column header: stage name, contact count, and the product amount needed for this stage */}
      <div className="flex shrink-0 items-start justify-between gap-2 px-3 pb-2 pt-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold leading-tight text-navy-900">{stage.label}</p>
          <p className="mt-0.5 text-xs text-navy-500">
            Needed <span className="font-medium tabular-nums text-brand-700">{formatRupees(centsToRupees(neededCents))}</span>
          </p>
        </div>
        <span className={`flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${contacts.length > 0 ? "bg-white text-brand-700 shadow-xs ring-1 ring-brand-100" : "bg-navy-100 text-navy-400"}`}>
          {contacts.length}
        </span>
      </div>

      {/* Cards */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3">
        {contacts.length === 0 ? (
          <div className="rounded-control border border-dashed border-navy-200 p-4 text-center text-xs text-navy-400">No contacts</div>
        ) : (
          contacts.map((c) => <PipelineCard key={c.id} contact={c} summary={productTotals.get(c.id)} onClick={() => onCardClick?.(c)} />)
        )}
      </div>
    </section>
  );
}

export default memo(PipelineColumn);
