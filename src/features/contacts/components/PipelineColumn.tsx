"use client";

import { useState } from "react";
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
  onDropContact?: (contactId: number, stage: PipelineStageItem) => void;
}

const TERMINAL_SLUGS = new Set(["won", "lost", "inactive", "inactive_dealer"]);

export default function PipelineColumn({ stage, contacts, productTotals, onCardClick, onDropContact }: Props) {
  const isTerminal = TERMINAL_SLUGS.has(stage.slug);
  const neededCents = sumProductCents(contacts, productTotals);
  const [isDropTarget, setIsDropTarget] = useState(false);

  return (
    <section
      aria-label={`${stage.label}, ${contacts.length} contacts, needed ${formatRupees(centsToRupees(neededCents))}`}
      className={`flex h-full w-[78vw] max-w-[280px] shrink-0 snap-start flex-col gap-2 overflow-y-auto rounded-xl transition-shadow sm:w-[240px] lg:w-[220px] ${isDropTarget ? "ring-2 ring-[#0E4D3A]/50 ring-offset-2" : ""}`}
      onDragOver={onDropContact ? (e) => {
        // Allow the drop only for a card dragged from this board.
        if (!Array.from(e.dataTransfer.types).includes("text/plain")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDropTarget) setIsDropTarget(true);
      } : undefined}
      onDragLeave={onDropContact ? (e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDropTarget(false);
      } : undefined}
      onDrop={onDropContact ? (e) => {
        e.preventDefault();
        setIsDropTarget(false);
        const contactId = Number(e.dataTransfer.getData("text/plain"));
        if (Number.isInteger(contactId) && contactId > 0) onDropContact(contactId, stage);
      } : undefined}
    >
      {/* Column header: stage name, contact count, and the product amount needed for this stage */}
      <div className={`flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 ${isTerminal ? "bg-gray-100" : "border border-gray-200 bg-white shadow-sm"}`}>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight text-[#1A1C21]">{stage.label}</p>
          <p className="mt-0.5 text-xs text-[#6B7080]">
            Needed <span className="font-semibold tabular-nums text-[#0E4D3A]">{formatRupees(centsToRupees(neededCents))}</span>
          </p>
        </div>
        <span className={`flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
          contacts.length > 0
            ? "bg-[#E7F5EE] text-[#0E4D3A]"
            : "bg-gray-100 text-[#9BA3B4]"
        }`}>
          {contacts.length}
        </span>
      </div>

      {/* Cards */}
      <div className="flex flex-col gap-2 pb-4">
        {contacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 p-4 text-center text-xs text-[#9BA3B4]">
            No contacts
          </div>
        ) : (
          contacts.map((c) => (
            <PipelineCard key={c.id} contact={c} summary={productTotals.get(c.id)} onClick={() => onCardClick?.(c)} />
          ))
        )}
      </div>
    </section>
  );
}
