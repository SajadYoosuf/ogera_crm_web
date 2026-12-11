"use client";

import type { ReactNode } from "react";
import { cn } from "./cn";

/** Makes a SummaryTile a filter toggle: pressed while its filter is on. The label says what choosing it shows. */
export function SummaryTileButton({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex min-w-0 rounded-card text-left transition-transform focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 [&>*]:w-full",
        active ? "ring-2 ring-brand-600/60" : "hover:-translate-y-px motion-reduce:hover:translate-y-0",
      )}
    >
      {children}
    </button>
  );
}
