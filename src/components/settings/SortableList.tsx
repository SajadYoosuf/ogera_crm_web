"use client";

/**
 * Rows you put in order by dragging their handle. With the keyboard, focus a handle and press the up or
 * down arrow. The new order is reported as a list of ids.
 */

import { DndContext, PointerSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

type Props<T> = {
  items: T[];
  nameOf: (item: T) => string;
  disabled?: boolean;
  onReorder: (ids: number[]) => void;
  /** The row's content, given its drag handle. */
  children: (item: T, handle: ReactNode) => ReactNode;
  rowClassName?: (item: T) => string;
};

export default function SortableList<T extends { id: number }>({ items, nameOf, disabled = false, onReorder, children, rowClassName }: Props<T>) {
  // A few pixels of movement before a drag starts, so a plain click on the handle does nothing.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const ids = items.map((i) => i.id);

  function place(from: number, to: number) {
    if (from < 0 || to < 0 || to >= ids.length || from === to) return;
    onReorder(moved(ids, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter}
      onDragEnd={({ active, over }: DragEndEvent) => { if (over) place(ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id))); }}>
      <ul className="divide-y divide-navy-100">
        {items.map((item, index) => (
          <Row key={item.id} id={item.id} name={nameOf(item)} disabled={disabled} className={rowClassName?.(item)} onStep={(step) => place(index, index + step)}>
            {(handle) => children(item, handle)}
          </Row>
        ))}
      </ul>
    </DndContext>
  );
}

function Row({ id, name, disabled, className, onStep, children }: {
  id: number;
  name: string;
  disabled: boolean;
  className?: string;
  onStep: (step: -1 | 1) => void;
  children: (handle: ReactNode) => ReactNode;
}) {
  const { setNodeRef: setDrag, setActivatorNodeRef, attributes, listeners, transform, isDragging } = useDraggable({ id, disabled });
  const { setNodeRef: setDrop, isOver } = useDroppable({ id });

  const handle = (
    <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} disabled={disabled}
      aria-label={`Move ${name}. Drag, or press the up and down arrows.`} title="Drag to reorder"
      onKeyDown={(e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        onStep(e.key === "ArrowUp" ? -1 : 1);
      }}
      className="tap-square grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-control text-navy-400 hover:bg-navy-100 hover:text-navy-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 active:cursor-grabbing disabled:cursor-default disabled:opacity-40">
      <GripVertical className="size-4" aria-hidden="true" />
    </button>
  );

  return (
    <li ref={(node) => { setDrag(node); setDrop(node); }}
      style={transform ? { transform: `translate3d(0, ${transform.y}px, 0)` } : undefined}
      className={cn("bg-white", className, isDragging && "relative z-10 shadow-lg ring-1 ring-brand-600/40", isOver && !isDragging && "bg-brand-50")}>
      {children(handle)}
    </li>
  );
}
