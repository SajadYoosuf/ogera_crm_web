"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import PipelineColumn, { type ColumnKind } from "./PipelineColumn";
import MoveStageModal from "./MoveStageModal";
import { useIsPhone } from "@/hooks/useIsPhone";
import { PipelineCardView } from "./PipelineCard";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";
import { CLOSED_SLUGS, WIN_SLUGS, boardOrder } from "../dealStages";

interface Props {
  stages: PipelineStageItem[];
  contacts: PipelineContact[];
  /** The time the board was loaded; cards measure days in stage from it. */
  now: number;
  /** Value of every open deal on the board, in paise. */
  openCents: number;
  onCardClick?: (contact: PipelineContact) => void;
  /** Called when a card is dropped on a stage column. The "No stage" column never accepts drops. */
  onDropContact?: (contactId: number, stage: PipelineStageItem) => void;
  onCreateSale?: (contact: PipelineContact) => void;
}

const NO_STAGE: PipelineStageItem = { id: 0, slug: "_unassigned", label: "No stage yet", order_index: -1, contact_type: "" };

const kindOf = (slug: string): ColumnKind => (WIN_SLUGS.has(slug) ? "won" : CLOSED_SLUGS.has(slug) ? "closed" : "open");

export default function PipelineBoard({ stages, contacts, now, openCents, onCardClick, onDropContact, onCreateSale }: Props) {
  const [active, setActive] = useState<PipelineContact | null>(null);
  // The card whose "Move" list is open (phones, where dragging across columns is hard).
  const [moving, setMoving] = useState<PipelineContact | null>(null);
  // Lost and Inactive fold into a thin strip on wider screens. On a phone each column is a full screen, and a strip
  // beside it only wastes room and hides what the stage chip above promised, so there they open as normal columns.
  const phone = useIsPhone();
  // Closed stages (Lost, Inactive) start folded; these are the ones opened by hand.
  const [opened, setOpened] = useState<Set<number>>(() => new Set());
  const toggle = useCallback((id: number) => {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  // Mouse: drag starts after 6px, so a plain click still opens the card.
  // Touch: press and hold briefly to pick a card up, so swiping still scrolls the board.
  // Keyboard: Space picks a card up, arrows move it, Space drops it, Escape cancels (Enter opens it).
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const ordered = useMemo(() => boardOrder(stages), [stages]);

  const { byStage, unassigned } = useMemo(() => {
    const map = new Map<number, PipelineContact[]>();
    for (const stage of stages) map.set(stage.id, []);
    // Contacts with no stage land in a "No stage yet" column of their own.
    const none: PipelineContact[] = [];
    for (const c of contacts) {
      const stageId = c.lead_stage?.stage_id;
      if (stageId !== undefined && stageId !== null && map.has(stageId)) map.get(stageId)!.push(c);
      else none.push(c);
    }
    return { byStage: map, unassigned: none };
  }, [stages, contacts]);

  const handleStart = (event: DragStartEvent) => setActive(contacts.find((c) => c.id === Number(event.active.id)) ?? null);
  const handleEnd = (event: DragEndEvent) => {
    setActive(null);
    const stage = event.over ? stages.find((s) => s.id === Number(event.over!.id)) : undefined;
    if (stage) onDropContact?.(Number(event.active.id), stage);
  };

  // Phones show one column at a time; the chips above jump between them and follow the swipe.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const columns = useMemo(() => [...(unassigned.length > 0 ? [NO_STAGE] : []), ...ordered], [unassigned.length, ordered]);
  useEffect(() => {
    const root = scrollerRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (seen) setCurrent(Number((seen.target as HTMLElement).dataset.stageCol));
      },
      { root, threshold: [0.6] },
    );
    root.querySelectorAll("[data-stage-col]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [columns, opened]);

  // Keep the chip of the column on screen in view, so after a swipe or a jump to Lost the chip row follows.
  useEffect(() => {
    const row = chipsRef.current;
    const chip = row?.querySelector<HTMLElement>("[aria-current='true']");
    if (!row || !chip) return;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);

  const jumpTo = (id: number) => {
    const node = scrollerRef.current?.querySelector<HTMLElement>(`[data-stage-col="${id}"]`);
    node?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };
  const countOf = (stage: PipelineStageItem) => (stage.id === 0 ? unassigned.length : byStage.get(stage.id)?.length ?? 0);

  return (
    <DndContext sensors={sensors} onDragStart={handleStart} onDragEnd={handleEnd} onDragCancel={() => setActive(null)}>
      <div className="flex h-full min-h-0 flex-col gap-2">
        <nav ref={chipsRef} aria-label="Jump to a stage" className="relative -mx-4 flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:hidden">
          {columns.map((stage) => {
            const on = current === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => jumpTo(stage.id)}
                className={`tap inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium ring-1 transition-colors ${on ? "bg-navy-900 text-white ring-navy-900" : "bg-white text-navy-600 ring-navy-200"}`}
              >
                {stage.label}
                <span className={`tabular-nums ${on ? "text-white/70" : "text-navy-400"}`}>{countOf(stage).toLocaleString("en-IN")}</span>
              </button>
            );
          })}
        </nav>

        {/* On phones the columns snap one at a time. Snapping is off while a card is held, so the board can scroll under it. */}
        <div ref={scrollerRef} className={`flex min-h-0 flex-1 gap-3 overflow-x-auto overscroll-x-contain pb-2 ${active ? "" : "snap-x snap-mandatory sm:snap-none"}`}>
          {unassigned.length > 0 && (
            <PipelineColumn stage={NO_STAGE} kind="none" contacts={unassigned} now={now} openCents={openCents} onCardClick={onCardClick} onMove={setMoving} />
          )}
          {ordered.map((stage) => {
            const kind = kindOf(stage.slug);
            return (
              <PipelineColumn
                key={stage.id}
                stage={stage}
                kind={kind}
                contacts={byStage.get(stage.id) ?? []}
                now={now}
                openCents={openCents}
                collapsed={kind === "closed" && !opened.has(stage.id) && !phone}
                onToggle={kind === "closed" ? toggle : undefined}
                onCardClick={onCardClick}
                onDropContact={onDropContact}
                onCreateSale={onCreateSale}
                onMove={setMoving}
              />
            );
          })}
        </div>
      </div>
      <MoveStageModal
        contact={moving}
        stages={ordered}
        onClose={() => setMoving(null)}
        onPick={(contact, stage) => { setMoving(null); onDropContact?.(contact.id, stage); }}
      />
      <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
        {active ? (
          <div className="w-[256px] rotate-[1.5deg] cursor-grabbing rounded-control border border-brand-300 bg-white p-3 shadow-lg">
            <PipelineCardView contact={active} now={now} showAge={kindOf(active.lead_stage?.stage_slug ?? "") === "open"} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
