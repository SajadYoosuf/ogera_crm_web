"use client";

import { memo, type ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { ArrowRightLeft, Clock, Phone, ReceiptText } from "lucide-react";
import { PersonChip } from "@/components/ui";
import type { PipelineContact } from "@/features/contacts/api/contacts";
import { formatRupees, formatRupeesShort } from "@/lib/shared/format";
import { SLOW_DAYS, STUCK_DAYS, daysSince } from "../dealStages";

interface ViewProps {
  contact: PipelineContact;
  /** The time the board was loaded, so every card measures its age from the same moment. */
  now: number;
  /** Working stages show how long the deal has sat there; Won and the closed stages do not. */
  showAge?: boolean;
  /** Won with no sale yet: shows a "Create sale" button on the card. */
  onCreateSale?: (contact: PipelineContact) => void;
  /** Buttons on the phone line (Call, Move). Left out of the floating drag copy. */
  actions?: ReactNode;
}

interface Props extends Omit<ViewProps, "actions"> {
  /** Opens the contact. Takes the contact, so one stable function serves every card and memo can skip them. */
  onOpen?: (contact: PipelineContact) => void;
  /** Opens the phone "Move to stage" list. Left out where a card cannot change stage (the No stage column). */
  onMove?: (contact: PipelineContact) => void;
}

const AGE_TONE = (days: number) =>
  days >= STUCK_DAYS ? "bg-danger-50 text-danger-600 ring-danger-600/15" : days >= SLOW_DAYS ? "bg-warning-50 text-warning-600 ring-warning-600/15" : "bg-navy-50 text-navy-500 ring-navy-900/5";

/** Stops a press on a button inside the card from picking the card up. */
const keepFromDrag = {
  onMouseDown: (event: React.SyntheticEvent) => event.stopPropagation(),
  onTouchStart: (event: React.SyntheticEvent) => event.stopPropagation(),
  onKeyDown: (event: React.SyntheticEvent) => event.stopPropagation(),
};

/** The card as plain markup. The board draws it twice: in the column, and floating under the pointer while it is dragged. */
export function PipelineCardView({ contact, now, showAge = false, onCreateSale, actions }: ViewProps) {
  const rupees = Number(contact.products_total ?? "0") || 0;
  const count = contact.products_count ?? 0;
  const days = showAge ? daysSince(contact.lead_stage?.changed_at, now) : Number.NaN;
  const stageName = contact.lead_stage?.stage_name ?? "this stage";

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-[13.5px] font-semibold leading-5 text-navy-900">{contact.name || contact.phone}</p>
        {rupees > 0 && (
          <span title={formatRupees(rupees)} className="shrink-0 text-[13.5px] font-semibold leading-5 tabular-nums text-navy-900">
            {formatRupeesShort(rupees)}
          </span>
        )}
      </div>
      <p className="mt-0.5 truncate text-xs tabular-nums text-navy-500">
        {contact.phone}
        {contact.district ? <span className="text-navy-400"> · {contact.district}</span> : null}
      </p>
      <p className="mt-1 text-xs text-navy-400">{count === 0 ? "No products yet" : `${count} ${count === 1 ? "product" : "products"}`}</p>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-navy-100 pt-2.5">
        <PersonChip name={contact.assigned_to?.name} className="min-w-0 text-xs" />
        {!Number.isNaN(days) && (
          <span
            title={`In ${stageName} for ${days} ${days === 1 ? "day" : "days"}`}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ring-1 ${AGE_TONE(days)}`}
          >
            <Clock aria-hidden="true" className="size-3" />
            {days === 0 ? "Today" : `${days}d`}
          </span>
        )}
      </div>

      {actions}

      {contact.sale_pending && (
        onCreateSale ? (
          <button
            type="button"
            {...keepFromDrag}
            onClick={(event) => { event.stopPropagation(); onCreateSale(contact); }}
            className="tap mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-control bg-warning-50 text-xs font-semibold text-warning-600 ring-1 ring-warning-600/20 transition-colors hover:bg-warning-200/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-warning-600/40"
          >
            <ReceiptText aria-hidden="true" className="size-3.5" />
            Sale pending · Create sale
          </button>
        ) : (
          <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-600">
            <ReceiptText aria-hidden="true" className="size-3" />
            Sale pending
          </p>
        )
      )}
    </>
  );
}

function PipelineCard({ contact, now, showAge, onOpen, onCreateSale, onMove }: Props) {
  const onClick = () => onOpen?.(contact);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: contact.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === "Enter") onClick?.(); else listeners?.onKeyDown?.(e); }}
      className={`cursor-grab touch-manipulation select-none rounded-control border border-navy-200/80 bg-white p-3 shadow-card transition-[border-color,box-shadow,opacity] duration-150 [contain:layout_paint] hover:border-brand-300 hover:shadow-glass focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 motion-reduce:transition-none ${isDragging ? "opacity-30" : ""}`}
    >
      <PipelineCardView
        contact={contact} now={now} showAge={showAge} onCreateSale={onCreateSale}
        actions={(contact.phone || onMove) ? (
          // Phone only: two big labelled buttons. Dragging a card across a phone is a last resort.
          <span className="mt-2.5 grid grid-cols-2 gap-2 sm:hidden">
            {contact.phone ? (
              <a
                href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${contact.name || contact.phone}`}
                {...keepFromDrag} onClick={(event) => event.stopPropagation()}
                className="tap flex h-10 items-center justify-center gap-1.5 rounded-control bg-brand-600 text-sm font-semibold text-white shadow-brand transition-colors hover:bg-brand-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
              >
                <Phone aria-hidden="true" className="size-4" />
                Call
              </a>
            ) : <span />}
            {onMove && (
              <button
                type="button" aria-label={`Move ${contact.name || contact.phone} to another stage`}
                {...keepFromDrag} onClick={(event) => { event.stopPropagation(); onMove(contact); }}
                className="tap flex h-10 items-center justify-center gap-1.5 rounded-control border border-navy-200 bg-white text-sm font-semibold text-navy-800 transition-colors hover:bg-navy-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
              >
                <ArrowRightLeft aria-hidden="true" className="size-4" />
                Move
              </button>
            )}
          </span>
        ) : undefined}
      />
    </div>
  );
}

// Cards only re-render when their own contact changes, so a drag over the board stays smooth.
export default memo(PipelineCard);
