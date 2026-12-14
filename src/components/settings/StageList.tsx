"use client";

/**
 * An ordered list of stages (lead statuses, deal stages): drag to reorder, show or hide, rename, delete.
 * Every row has the same columns; a built-in stage says so where its switch would be.
 */

import { Lock } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, Switch, cn } from "@/components/ui";
import DeleteDialog from "./DeleteDialog";
import { DeleteButton, RenameButton } from "./RowActions";
import SortableList from "./SortableList";

export type Stage = {
  id: number;
  name: string;
  /** Built in: can be renamed, but not hidden or deleted. */
  locked: boolean;
  active: boolean;
  /** Small note under the name, such as "4 contacts". */
  note?: string;
};

type Props = {
  stages: Stage[];
  busy: boolean;
  maxLength: number;
  /** False stops hidden stages being shown again (a limit is reached). */
  canShow?: boolean;
  /** The shown stages' ids in their new order. */
  onReorder: (ids: number[]) => void;
  onRename: (id: number, name: string) => Promise<boolean>;
  onToggle: (id: number, active: boolean) => void;
  /** Leave out when the server never erases these; hiding is then the only removal. Resolves to the reason when refused. */
  onDelete?: (id: number) => Promise<string | null>;
  empty?: ReactNode;
};

export default function StageList({ stages, busy, maxLength, canShow = true, onReorder, onRename, onToggle, onDelete, empty }: Props) {
  const [editing, setEditing] = useState<{ id: number; value: string } | null>(null);
  const [deleting, setDeleting] = useState<Stage | null>(null);
  const shown = stages.filter((s) => s.active);
  const hidden = stages.filter((s) => !s.active);

  async function save() {
    if (!editing?.value.trim()) return;
    if (await onRename(editing.id, editing.value.trim())) setEditing(null);
  }

  const row = (stage: Stage, lead: ReactNode, place: number | null) => (
    <div className="flex min-h-16 flex-wrap items-center gap-3 px-2 py-2 sm:px-3">
      {lead}
      <span aria-hidden="true" className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold", place ? "bg-brand-50 text-brand-700" : "bg-navy-100 text-navy-400")}>{place ?? "–"}</span>

      {editing?.id === stage.id ? (
        <form className="flex min-w-0 flex-1 flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <input autoFocus aria-label={`Rename ${stage.name}`} value={editing.value} maxLength={maxLength}
            onChange={(e) => setEditing({ id: stage.id, value: e.target.value })}
            onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }}
            className="crm-input min-w-0 flex-1" />
          <Button type="submit" variant="primary" disabled={busy || !editing.value.trim()}>Save</Button>
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <p className={cn("truncate text-sm font-semibold", stage.active ? "text-navy-900" : "text-navy-500")}>{stage.name}</p>
            {stage.note && <p className="truncate text-[13px] text-navy-500">{stage.note}</p>}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <div className="mr-2 flex w-28 items-center justify-end gap-2">
              {stage.locked ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 px-2.5 py-1 text-xs font-medium text-navy-600" title="Built in: always shown, can't be deleted">
                  <Lock className="size-3" aria-hidden="true" />Built in
                </span>
              ) : (
                <>
                  <span aria-hidden="true" className="text-xs text-navy-500">{stage.active ? "Shown" : "Hidden"}</span>
                  <Switch className="shrink-0 items-center gap-0 [&>button]:mt-0" label={<span className="sr-only">Show {stage.name}</span>} checked={stage.active}
                    disabled={busy || (!stage.active && !canShow)} onCheckedChange={(on) => onToggle(stage.id, on)} />
                </>
              )}
            </div>
            <RenameButton name={stage.name} onClick={() => setEditing({ id: stage.id, value: stage.name })} />
            {onDelete && (stage.locked
              ? <span className="size-11 sm:size-9" aria-hidden="true" />
              : <DeleteButton name={stage.name} onClick={() => setDeleting(stage)} />)}
          </div>
        </>
      )}
    </div>
  );

  if (stages.length === 0) return <div className="p-6 text-center text-sm text-navy-500">{empty}</div>;

  return (
    <>
      <SortableList items={shown} nameOf={(s) => s.name} disabled={busy} onReorder={onReorder}>
        {(stage, handle) => row(stage, handle, shown.indexOf(stage) + 1)}
      </SortableList>
      {hidden.length > 0 && (
        <ul className="divide-y divide-navy-100 border-t border-navy-100 bg-navy-50/70">
          {hidden.map((stage) => <li key={stage.id}>{row(stage, <span className="size-9 shrink-0" aria-hidden="true" />, null)}</li>)}
        </ul>
      )}
      {deleting && onDelete && (
        <DeleteDialog name={deleting.name} busy={busy} onClose={() => setDeleting(null)} onDelete={() => onDelete(deleting.id)}
          onHide={deleting.active ? () => onToggle(deleting.id, false) : undefined} />
      )}
    </>
  );
}
