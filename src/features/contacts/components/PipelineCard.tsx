"use client";

import type { PipelineContact } from "@/features/contacts/api/contacts";
import { centsToRupees, type ProductSummary } from "@/features/contacts/hooks/usePipelineProductTotals";
import { formatRupees } from "@/lib/shared/format";

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

const AVATAR_TONES = [
  "bg-brand-50 text-brand-700",
  "bg-[#E0F2FE] text-[#0B6AA8]",
  "bg-[#DCFCE7] text-[#167A44]",
  "bg-[#FEF3C7] text-[#9A6200]",
  "bg-[#FCE7F3] text-[#A8326E]",
];

interface Props {
  contact: PipelineContact;
  /** Undefined while loading or when the products could not be loaded. */
  summary?: ProductSummary;
  onClick?: () => void;
}

export default function PipelineCard({ contact, summary, onClick }: Props) {
  const initial = (contact.name || contact.phone).charAt(0).toUpperCase();
  const tone = AVATAR_TONES[contact.id % AVATAR_TONES.length];
  const addedDate = DATE_FORMAT.format(new Date(contact.created_at));

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(e) => {
        // The contact id travels with the drag; the stage column reads it on drop.
        e.dataTransfer.setData("text/plain", String(contact.id));
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      className="cursor-grab rounded-xl active:cursor-grabbing border border-navy-200 bg-white p-3 shadow-sm transition-[border-color,box-shadow,background-color] duration-150 hover:border-[#9ED8B8] hover:shadow-md active:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] motion-reduce:transition-none"
    >
      <div className="flex items-start gap-2.5">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${tone}`} aria-hidden="true">
          {initial}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight text-navy-900">{contact.name}</p>
          <p className="truncate text-xs text-navy-500">{contact.phone}</p>
        </div>
        {/* FE-36: won, and no sale created since */}
        {contact.sale_pending && (
          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
            Sale pending
          </span>
        )}
      </div>

      {/* Products attached to this contact: how many, and the amount they add up to */}
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-[#F4FAF7] px-2.5 py-1.5">
        <span className="text-[11px] text-navy-500">
          {summary === undefined ? "Products —" : summary.count === 0 ? "No products" : `${summary.count} product${summary.count === 1 ? "" : "s"}`}
        </span>
        <span className="text-xs font-semibold tabular-nums text-brand-700">
          {summary === undefined ? "—" : formatRupees(centsToRupees(summary.totalCents))}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="truncate text-xs text-[#9BA3B4]">{contact.district || "—"}</span>
        {contact.assigned_to && (
          <span className="max-w-[90px] truncate text-xs text-navy-500" title={contact.assigned_to.name}>
            {contact.assigned_to.name.split(" ")[0]}
          </span>
        )}
      </div>

      <div className="mt-1.5 text-[11px] text-[#9BA3B4]">{addedDate}</div>
    </div>
  );
}
