"use client";

import { memo, useEffect, useRef, useState } from "react";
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

/** Cards drawn at first, and added each time the list is scrolled near its end. */
const FIRST_CARDS = 30;
const MORE_CARDS = 60;

const TERMINAL_SLUGS = new Set(["won", "lost", "inactive", "inactive_dealer"]);
// Won reads green, lost and inactive read grey, so the end of the board is clear at a glance.
const ACCENT = (slug: string) => (slug === "won" ? "bg-brand-gradient" : TERMINAL_SLUGS.has(slug) ? "bg-navy-300" : "bg-navy-200");

function PipelineColumn({ stage, contacts, productTotals, onCardClick, onDropContact }: Props) {
  const neededCents = sumProductCents(contacts, productTotals);
  const { setNodeRef, isOver } = useDroppable({ id: stage.id, disabled: !onDropContact });
  const isDropTarget = isOver;
  // A column can hold thousands of contacts. Drawing them all makes the page slow and every drag stutter, so
  // the column draws the first few and adds more as its list is scrolled; the count and amount still cover all.
  const [shown, setShown] = useState(FIRST_CARDS);
  const listRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const hasMore = contacts.length > shown;
  useEffect(() => {
    const target = moreRef.current;
    if (!hasMore || !target) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setShown((n) => n + MORE_CARDS); },
      { root: listRef.current, rootMargin: "0px 0px 400px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, shown]);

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
      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pb-3">
        {contacts.length === 0 ? (
          <div className="rounded-control border border-dashed border-navy-200 p-4 text-center text-xs text-navy-400">No contacts</div>
        ) : (
          contacts.slice(0, shown).map((c) => <PipelineCard key={c.id} contact={c} summary={productTotals.get(c.id)} onOpen={onCardClick} />)
        )}
        {hasMore && (
          <div ref={moreRef}>
            <button
              type="button"
              onClick={() => setShown((n) => n + MORE_CARDS)}
              className="tap w-full rounded-control border border-dashed border-navy-200 bg-white/60 px-3 py-2 text-xs font-medium text-navy-600 hover:border-navy-300 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
            >
              Show more ({(contacts.length - shown).toLocaleString("en-IN")} left)
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default memo(PipelineColumn);
