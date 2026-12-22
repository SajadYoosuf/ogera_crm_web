"use client";

/**
 * MoveStageModal — move a deal to another stage without dragging. Dragging a card across a phone screen, one
 * column at a time, is hard; this is "Move" on the card, then one tap on the stage. The board decides what
 * happens next (Lost asks for a reason first), exactly as for a drop.
 */

import { Modal, cn } from "@/components/ui";
import type { PipelineContact, PipelineStageItem } from "@/features/contacts/api/contacts";

type Props = {
  contact: PipelineContact | null;
  stages: PipelineStageItem[];
  onPick: (contact: PipelineContact, stage: PipelineStageItem) => void;
  onClose: () => void;
};

export default function MoveStageModal({ contact, stages, onPick, onClose }: Props) {
  const currentId = contact?.lead_stage?.stage_id ?? null;
  return (
    <Modal open={contact !== null} onClose={onClose} title="Move to stage" description={contact ? contact.name || contact.phone : undefined} size="sm">
      <ul className="-mx-2 max-h-[55dvh] overflow-y-auto" role="listbox" aria-label="Stages">
        {stages.map((stage) => {
          const selected = stage.id === currentId;
          return (
            <li key={stage.id} role="none">
              <button
                type="button" role="option" aria-selected={selected}
                onClick={() => contact && (selected ? onClose() : onPick(contact, stage))}
                className={cn(
                  "flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-3 text-left text-[15px] transition-colors hover:bg-navy-50",
                  selected ? "bg-brand-50 font-semibold text-brand-800" : "text-navy-900",
                )}
              >
                <span className="truncate">{stage.label}</span>
                {selected && <span className="shrink-0 text-xs font-medium text-brand-700">Now here ✓</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
