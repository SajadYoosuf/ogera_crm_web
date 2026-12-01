"use client";

import PipelineColumn from "./PipelineColumn";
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
  const byStage = new Map<number, PipelineContact[]>();
  for (const stage of stages) byStage.set(stage.id, []);

  // Contacts with no stage land in a virtual "Unassigned" bucket (stage_id absent/null).
  const unassigned: PipelineContact[] = [];
  for (const c of contacts) {
    const stageId = c.lead_stage?.stage_id;
    if (stageId !== undefined && stageId !== null && byStage.has(stageId)) {
      byStage.get(stageId)!.push(c);
    } else {
      unassigned.push(c);
    }
  }

  // On phones the columns snap one at a time, so each stage stays readable without a wide horizontal swipe.
  return (
    <div className="flex h-full min-h-0 snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-4 pt-1 scroll-pl-0">
      {unassigned.length > 0 && (
        <PipelineColumn
          stage={{ id: 0, slug: "_unassigned", label: "No Stage", order_index: -1, contact_type: "" }}
          contacts={unassigned}
          productTotals={productTotals}
          onCardClick={onCardClick}
        />
      )}
      {stages.map((stage) => (
        <PipelineColumn
          key={stage.id}
          stage={stage}
          contacts={byStage.get(stage.id) ?? []}
          productTotals={productTotals}
          onCardClick={onCardClick}
          onDropContact={onDropContact}
        />
      ))}
    </div>
  );
}
