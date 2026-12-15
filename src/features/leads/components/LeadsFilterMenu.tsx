"use client";

import { useEffect, useRef, useState } from "react";
import FilterSelect from "@/components/FilterSelect";
import type { FilterGroup } from "@/components/FilterPanel";
import { Button, UiIcon } from "@/components/ui";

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
      <Button aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((previous) => !previous)} leadingIcon={<UiIcon name="filter" />} className="w-full sm:w-auto">
        Filter
        {activeCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-gradient px-1.5 text-[11px] font-semibold text-white">{activeCount}</span>}
      </Button>

      {open && (
        // Phones: a full-screen sheet that scrolls, so the nested option lists are never clipped.
        // Wider screens: a panel under the button.
        <div role="dialog" aria-label="Filter leads" className="fixed inset-0 z-[1100] overflow-y-auto bg-white p-5 sm:absolute sm:inset-auto sm:right-0 sm:z-30 sm:mt-2 sm:top-full sm:w-[min(640px,calc(100vw-2rem))] sm:overflow-visible sm:rounded-card sm:border sm:border-navy-200 sm:shadow-lg">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-navy-900">Filter leads</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close filters" className="flex size-11 items-center justify-center rounded-control text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-800 sm:hidden">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            {groups.map((group) => (
              <div key={group.key}>
                <span className="mb-1.5 block text-xs font-medium text-navy-600">{group.label}</span>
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
          <div className="mt-5 flex items-center justify-between border-t border-navy-100 pt-4">
            <button type="button" onClick={onClear} disabled={activeCount === 0} className="text-sm font-medium text-navy-500 transition-colors hover:text-navy-800 disabled:opacity-40">
              Reset all
            </button>
            <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
          </div>
        </div>
      )}
    </div>
  );
}
