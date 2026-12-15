"use client";

/** A row's actions as icon buttons in the row itself, so each takes one click. */

import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

export const ICON_BUTTON = "!size-11 !min-h-0 !px-0 sm:!size-9";

export function RenameButton({ name, onClick, disabled, label = "Rename" }: { name: string; onClick: () => void; disabled?: boolean; label?: "Rename" | "Edit" }) {
  return (
    <Button variant="ghost" className={ICON_BUTTON} aria-label={`${label} ${name}`} title={label} disabled={disabled} onClick={onClick}>
      <Pencil className="size-4" aria-hidden="true" />
    </Button>
  );
}

export function DeleteButton({ name, onClick, disabled, reason }: { name: string; onClick: () => void; disabled?: boolean; reason?: string }) {
  // The wrapper keeps the reason readable on hover while the button is disabled.
  return (
    <span title={reason ?? "Delete"}>
      <Button variant="ghost" className={ICON_BUTTON} aria-label={`Delete ${name}`} disabled={disabled} onClick={onClick}>
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
    </span>
  );
}
