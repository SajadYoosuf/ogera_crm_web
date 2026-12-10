"use client";

import { memo } from "react";
import { useDraggable } from "@dnd-kit/core";
import type { PipelineContact } from "@/features/contacts/api/contacts";
import { centsToRupees, type ProductSummary } from "@/features/contacts/hooks/usePipelineProductTotals";
import { formatRupees } from "@/lib/shared/format";

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

interface Props {
  contact: PipelineContact;
  /** Undefined while loading or when the products could not be loaded. */
  summary?: ProductSummary;
  /** Opens the contact. Takes the contact, so one stable function serves every card and memo can skip them. */
  onOpen?: (contact: PipelineContact) => void;
}

/** The card as plain markup. The board draws it twice: in the column, and floating under the pointer while it is dragged. */
export function PipelineCardView({ contact, summary }: { contact: PipelineContact; summary?: ProductSummary }) {
  const initial = (contact.name || contact.phone).charAt(0).toUpperCase();
  const addedDate = DATE_FORMAT.format(new Date(contact.created_at));
  return (
    <>
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 ring-1 ring-brand-100" aria-hidden="true">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-tight text-navy-900">{contact.name}</p>
          <p className="truncate text-xs text-navy-500">{contact.phone}</p>
        </div>
        {/* FE-36: won, and no sale created since */}
        {contact.sale_pending && (
          <span className="shrink-0 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-600">
            Sale pending
          </span>
        )}
      </div>

      {/* Products attached to this contact: how many, and the amount they add up to */}
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md bg-brand-50/70 px-2.5 py-1.5">
        <span className="text-[11px] text-navy-500">
          {summary === undefined ? "Products —" : summary.count === 0 ? "No products" : `${summary.count} product${summary.count === 1 ? "" : "s"}`}
        </span>
        <span className="text-xs font-medium tabular-nums text-brand-700">
          {summary === undefined ? "—" : formatRupees(centsToRupees(summary.totalCents))}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-navy-400">{contact.district || "—"}</span>
        {contact.assigned_to && (
          <span className="max-w-[90px] truncate text-xs text-navy-500" title={contact.assigned_to.name}>
            {contact.assigned_to.name.split(" ")[0]}
          </span>
        )}
      </div>

      <div className="mt-1.5 text-[11px] text-navy-400">{addedDate}</div>
    </>
  );
}

function PipelineCard({ contact, summary, onOpen }: Props) {
  const onClick = () => onOpen?.(contact);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: contact.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter") onClick?.(); else listeners?.onKeyDown?.(e); }}
      className={`cursor-grab touch-manipulation select-none rounded-control border border-navy-200/80 bg-white p-3 shadow-card transition-[border-color,box-shadow,opacity] duration-150 hover:border-brand-300 hover:shadow-glass focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 motion-reduce:transition-none ${isDragging ? "opacity-30" : ""}`}
    >
      <PipelineCardView contact={contact} summary={summary} />
    </div>
  );
}

// Cards only re-render when their own contact or product summary changes, so a drag over the board stays smooth.
export default memo(PipelineCard);
