"use client";

import { useMemo, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import PipelineColumn from "./PipelineColumn";
import { PipelineCardView } from "./PipelineCard";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";
import type { ProductSummaryMap } from "@/features/contacts/hooks/usePipelineProductTotals";

interface Props {
  stages: PipelineStageItem[];
  contacts: PipelineContact[];
  productTotals: ProductSummaryMap;
  onCardClick?: (contact: PipelineContact) => void;
  /** Called when a card is dropped on a stage column. The unassigned column never accepts drops. */
  onDropContact?: (contactId: number, stage: PipelineStageItem) => void;
}

export default function PipelineBoard({ stages, contacts, productTotals, onCardClick, onDropContact }: Props) {
  const [active, setActive] = useState<PipelineContact | null>(null);

  // Mouse: drag starts after 6px, so a plain click still opens the card.
  // Touch: press and hold briefly to pick a card up, so swiping still scrolls the board.
  // Keyboard: Space picks a card up, arrows move it, Space drops it, Escape cancels (Enter opens it).
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const { byStage, unassigned } = useMemo(() => {
    const map = new Map<number, PipelineContact[]>();
    for (const stage of stages) map.set(stage.id, []);
    // Contacts with no stage land in a virtual "Unassigned" bucket (stage_id absent/null).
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

  // On phones the columns snap one at a time. Snapping is off while a card is held, so the board can scroll under it.
  return (
    <DndContext sensors={sensors} onDragStart={handleStart} onDragEnd={handleEnd} onDragCancel={() => setActive(null)}>
      <div className={`flex h-full min-h-0 gap-3 overflow-x-auto overscroll-x-contain pb-2 ${active ? "" : "snap-x snap-mandatory sm:snap-none"}`}>
        {unassigned.length > 0 && (
          <PipelineColumn
            stage={{ id: 0, slug: "_unassigned", label: "No Stage", order_index: -1, contact_type: "" }}
            contacts={unassigned}
            productTotals={productTotals}
            onCardClick={onCardClick}
          />
        )}
        {stages.map((stage) => (
          <PipelineColumn key={stage.id} stage={stage} contacts={byStage.get(stage.id) ?? []} productTotals={productTotals} onCardClick={onCardClick} onDropContact={onDropContact} />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 160, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
        {active ? (
          <div className="w-[240px] rotate-[1.5deg] cursor-grabbing rounded-control border border-brand-300 bg-white p-3 shadow-lg">
            <PipelineCardView contact={active} summary={productTotals.get(active.id)} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
