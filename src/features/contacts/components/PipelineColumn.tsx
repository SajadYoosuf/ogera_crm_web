"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { ChevronsLeftRight, ChevronsRightLeft } from "lucide-react";
import PipelineCard from "./PipelineCard";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";
import { formatRupees, formatRupeesShort } from "@/lib/shared/format";
import { dealCents } from "../dealStages";

/** open: a working stage; won: the success column; closed: Lost or Inactive; none: deals with no stage yet. */
export type ColumnKind = "open" | "won" | "closed" | "none";

interface Props {
  stage: PipelineStageItem;
  kind: ColumnKind;
  contacts: PipelineContact[];
  now: number;
  /** Value of every open deal on the board, in paise, so a working stage can show its share. */
  openCents: number;
  /** Closed stages start folded into a narrow strip; set with onToggle. */
  collapsed?: boolean;
  onToggle?: (stageId: number) => void;
  onCardClick?: (contact: PipelineContact) => void;
  /** Set on stage columns only; "No stage" leaves it out, so it does not accept drops. */
  onDropContact?: (contactId: number, stage: PipelineStageItem) => void;
  onCreateSale?: (contact: PipelineContact) => void;
  /** Opens the phone "Move to stage" list for a card. */
  onMove?: (contact: PipelineContact) => void;
}

/** Cards drawn at first, and added each time the list is scrolled near its end. */
const FIRST_CARDS = 30;
const MORE_CARDS = 60;

const ACCENT: Record<ColumnKind, string> = {
  open: "bg-brand-500/70",
  won: "bg-brand-gradient",
  closed: "bg-navy-300",
  none: "bg-warning-200",
};

const plural = (count: number) => `${count.toLocaleString("en-IN")} ${count === 1 ? "deal" : "deals"}`;

function PipelineColumn({ stage, kind, contacts, now, openCents, collapsed = false, onToggle, onCardClick, onDropContact, onCreateSale, onMove }: Props) {
  const cents = useMemo(() => contacts.reduce((sum, contact) => sum + dealCents(contact), 0), [contacts]);
  const { setNodeRef, isOver, active } = useDroppable({ id: stage.id, disabled: !onDropContact });
  const dragging = Boolean(active) && Boolean(onDropContact);
  const name = `${stage.label}, ${plural(contacts.length)}, worth ${formatRupees(cents / 100)}`;

  // A column can hold thousands of deals. Drawing them all makes the page slow and every drag stutter, so
  // the column draws the first few and adds more as its list is scrolled; the count and amount still cover all.
  const [shown, setShown] = useState(FIRST_CARDS);
  const listRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const hasMore = !collapsed && contacts.length > shown;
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

  // Folded: a narrow strip with the name running down it. It still takes a dropped card, and while a card is
  // held it lights up, so Lost and Inactive are always one drag away without taking the board's width.
  if (collapsed) {
    return (
      <section
        ref={setNodeRef}
        data-stage-col={stage.id}
        aria-label={name}
        className={`flex h-full w-12 shrink-0 snap-start flex-col items-center overflow-hidden rounded-card border transition-[background-color,border-color,box-shadow] ${isOver ? "border-danger-600/60 bg-danger-50 ring-[3px] ring-danger-600/20" : dragging ? "border-dashed border-navy-300 bg-white" : "border-navy-200/70 bg-navy-50/80"}`}
      >
        <button
          type="button"
          onClick={() => onToggle?.(stage.id)}
          aria-label={`Show ${stage.label} deals`}
          title={`Show ${stage.label} deals`}
          className="tap flex w-full flex-1 flex-col items-center gap-3 py-3 text-navy-500 transition-colors hover:bg-white hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35"
        >
          <ChevronsLeftRight aria-hidden="true" className="size-4 shrink-0" />
          <span className="rounded-full bg-white px-1.5 text-[11px] font-semibold tabular-nums text-navy-600 ring-1 ring-navy-200">{contacts.length.toLocaleString("en-IN")}</span>
          <span className="whitespace-nowrap text-[13px] font-semibold [writing-mode:vertical-rl]">{stage.label}</span>
        </button>
      </section>
    );
  }

  const share = kind === "open" && openCents > 0 ? Math.min(100, (cents / openCents) * 100) : null;

  return (
    <section
      ref={setNodeRef}
      data-stage-col={stage.id}
      aria-label={name}
      className={`flex h-full w-[82vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-card border transition-[box-shadow,border-color,background-color] sm:w-[272px] ${isOver ? "border-brand-500 bg-brand-50/60 ring-[3px] ring-brand-600/25" : kind === "won" ? "border-brand-200/70 bg-brand-50/40" : "border-navy-200/70 bg-navy-50/80"}`}
    >
      <span aria-hidden="true" className={`h-1 shrink-0 ${ACCENT[kind]}`} />
      <header className="shrink-0 px-3 pb-2.5 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="min-w-0 truncate text-[13.5px] font-semibold leading-5 text-navy-900">{stage.label}</h2>
          <div className="flex shrink-0 items-center gap-1">
            <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${contacts.length > 0 ? "bg-white text-navy-700 shadow-xs ring-1 ring-navy-200" : "bg-navy-100 text-navy-400"}`}>
              {contacts.length.toLocaleString("en-IN")}
            </span>
            {kind === "closed" && onToggle && (
              <button
                type="button"
                onClick={() => onToggle(stage.id)}
                aria-label={`Fold ${stage.label}`}
                title="Fold"
                className="hidden size-6 items-center justify-center rounded-md text-navy-400 sm:flex transition-colors hover:bg-white hover:text-navy-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
              >
                <ChevronsRightLeft aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <p className="mt-0.5 flex items-baseline gap-1.5 text-xs text-navy-500">
          <span title={formatRupees(cents / 100)} className={`font-semibold tabular-nums ${kind === "won" ? "text-brand-700" : "text-navy-800"}`}>{formatRupeesShort(cents / 100)}</span>
          {share !== null && <span className="tabular-nums">· {Math.round(share)}% of open</span>}
          {kind === "none" && <span>· give these a stage</span>}
        </p>
        {share !== null && (
          <span aria-hidden="true" className="mt-2 block h-1 overflow-hidden rounded-full bg-navy-200/60">
            <span className="block h-full rounded-full bg-brand-gradient" style={{ width: `${Math.max(share, share > 0 ? 3 : 0)}%` }} />
          </span>
        )}
      </header>

      <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pb-3">
        {contacts.length === 0 ? (
          <div className={`rounded-control border border-dashed p-4 text-center text-xs ${dragging ? "border-brand-300 text-brand-700" : "border-navy-200 text-navy-400"}`}>
            {dragging ? "Drop here" : "No contacts"}
          </div>
        ) : (
          contacts.slice(0, shown).map((c) => (
            <PipelineCard key={c.id} contact={c} now={now} showAge={kind === "open"} onOpen={onCardClick} onCreateSale={kind === "won" ? onCreateSale : undefined} onMove={onMove} />
          ))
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
