"use client";

/**
 * LeadStatusSelect — ONE colour-coded control for a lead's status: the pill
 * itself is the trigger, clicking it opens a themed popup list (styled the
 * same way as FilterSelect/SelectField elsewhere in the app — native <select>
 * popups can't be themed). No separate read-only badge next to it, so there's
 * only ever one status indicator per row.
 *
 * Shows a spinner in place of the pill while saving, then a green "Saved"
 * pill briefly on success (driven by the parent, which owns the request).
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import { statusBadgeClass, statusDotClass } from "./LeadStatusPill";
import type { LeadStatus, LeadStatusOption } from "@/features/leads/api/leads";

type Props = {
  status: LeadStatus;
  statuses: LeadStatusOption[];
  onChange: (value: LeadStatus) => void;
  isUpdating: boolean;
  justUpdated: boolean;
  label: string;
  /** True for converted leads: show the status as plain text, no popup. */
  locked?: boolean;
};

export default function LeadStatusSelect({ status, statuses, onChange, isUpdating, justUpdated, label, locked = false }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listStyle = useFloatingPopover(open, rootRef, 180, 288);

  // "converted" isn't a lead_statuses row (it's set by the Convert action), but an
  // already-converted lead must still appear as an option so its current value shows.
  const options = status === "converted" && !statuses.some((s) => s.value === "converted")
    ? [...statuses, { value: "converted", label: "Converted" }]
    : statuses;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("mousedown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [open]);

  if (isUpdating) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-navy-100 px-2 text-xs font-medium text-navy-600">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-navy-400 border-t-transparent" aria-hidden="true" />
        Saving…
      </span>
    );
  }
  if (justUpdated) {
    return (
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-success-50 px-2 text-xs font-medium text-success-600">
        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>
        Saved
      </span>
    );
  }

  if (locked) {
    // Converted leads: plain pill, no popup, so the status cannot be changed here.
    return (
      <span
        title="Converted leads can't change status"
        className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-medium ${statusBadgeClass(status)}`}
      >
        {options.find((s) => s.value === status)?.label ?? status}
      </span>
    );
  }

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Change status for ${label}`}
        onClick={() => setOpen((previous) => !previous)}
        className={`relative inline-flex h-6 items-center gap-1 rounded-md px-2 before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-['']  text-xs font-medium transition-[filter] hover:brightness-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${statusBadgeClass(status)}`}
      >
        {options.find((s) => s.value === status)?.label ?? status}
        <svg className={`h-3 w-3 shrink-0 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {open && createPortal(
        <ul ref={listRef} style={listStyle} role="listbox" aria-label="Status" className="fixed z-[1100] overflow-y-auto rounded-card border border-navy-200 bg-white p-1.5 shadow-lg">
          {options.map((option) => {
            const selected = option.value === status;
            return (
              <li key={option.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => { setOpen(false); if (!selected) onChange(option.value); }}
                  className={`flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-sm transition-colors ${selected ? "bg-brand-50 font-medium text-navy-900" : "text-navy-700 hover:bg-navy-50"}`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass(option.value)}`} />
                  <span className="truncate">{option.label}</span>
                  {selected && <svg className="ml-auto h-4 w-4 shrink-0 text-brand-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
                </button>
              </li>
            );
          })}
        </ul>,
        document.body,
      )}
    </div>
  );
}
