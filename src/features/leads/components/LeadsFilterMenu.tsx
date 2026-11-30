"use client";

import { useEffect, useRef, useState } from "react";
import FilterSelect from "@/components/FilterSelect";
import type { FilterGroup } from "@/components/FilterPanel";
import { usePopoverFit } from "@/hooks/usePopoverFit";

/**
 * One "Filter" button that opens a panel with every Leads filter (source,
 * status, assigned to), so the toolbar row stays calm — same pattern as
 * ContactsFilterMenu, so the search box next to it never has to compete with
 * several separate dropdowns for width. The created-date range is a separate
 * button in the toolbar (before this one), not part of this panel.
 */
export default function LeadsFilterMenu({ groups, onChange, onClear, onDeleteMatching, deleteDisabled = false }: {
  groups: FilterGroup[]; onChange: (key: string, value: string) => void; onClear: () => void;
  /** Admin/manager only. When given, the panel shows "Delete matching leads". */
  onDeleteMatching?: () => void;
  /** True when no filter or search is set, so the bulk delete is not offered. */
  deleteDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeCount = groups.filter((group) => group.value).length;
  const popoverStyle = usePopoverFit(open, rootRef, 560);
  const isFloating = open && typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches;

  useEffect(() => {
    if (!open) return;
    // FilterSelect renders its option list in a portal on <body>, so a tap on an option is "outside"
    // this panel. Treat those taps as inside, or the panel closes before the option is picked.
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('[role="listbox"]')) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("mousedown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((previous) => !previous)}
        className="inline-flex h-[38px] items-center gap-1.5 rounded-[8px] border border-[#E1E1E6] bg-white px-3 text-sm font-medium text-[#3A3E4A] transition-colors hover:bg-[#F3F3F5]"
      >
        <svg className="h-[15px] w-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8.5V19l-4 2v-7.5z" /></svg>
        Filter
        {activeCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0E4D3A] px-1.5 text-[11px] font-bold text-white">{activeCount}</span>}
      </button>

      {open && (
        // Phones: a full-screen sheet that scrolls, so the nested option lists are never clipped.
        // Wider screens: a panel under the button.
        <div role="dialog" aria-label="Filter leads" style={isFloating ? popoverStyle : undefined} className="fixed inset-0 z-[1100] overflow-y-auto bg-white p-5 sm:absolute sm:inset-auto sm:z-30 sm:mt-2 sm:top-full sm:overflow-visible sm:rounded-2xl sm:shadow-xl sm:ring-1 sm:ring-slate-900/5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-[#0a192f]">Filter leads</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close filters" className="flex size-11 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 sm:hidden">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            {groups.map((group) => (
              <div key={group.key}>
                <span className="mb-1.5 block text-xs font-semibold text-slate-500">{group.label}</span>
                <FilterSelect
                  compact
                  hideLabel
                  label={group.label}
                  value={group.value}
                  onChange={(value) => onChange(group.key, value)}
                  options={[{ value: "", label: "All" }, ...group.options]}
                  className="w-full"
                />
              </div>
            ))}
          </div>
          {/* Bulk delete is hidden on phones; it stays available in the desktop panel. */}
          {onDeleteMatching && (
            <div className="mt-5 hidden border-t border-slate-100 pt-4 sm:block">
              <button
                type="button"
                disabled={deleteDisabled}
                onClick={() => { setOpen(false); onDeleteMatching(); }}
                className="h-10 w-full rounded-xl border border-rose-200 bg-white text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Delete matching leads
              </button>
              {deleteDisabled && <p className="mt-2 text-xs text-slate-500">Set a filter or search first, so you don&apos;t delete every lead.</p>}
            </div>
          )}
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <button type="button" onClick={onClear} disabled={activeCount === 0} className="text-sm font-semibold text-slate-500 transition-colors hover:text-slate-800 disabled:opacity-40">
              Reset all
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-800">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
