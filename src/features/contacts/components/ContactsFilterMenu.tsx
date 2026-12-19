"use client";

import { useEffect, useRef, useState } from "react";
import FilterSelect from "@/components/FilterSelect";
import { Button, UiIcon } from "@/components/ui";
import type { FilterGroup } from "@/components/FilterPanel";

/** One "Filters" button that opens a panel with every secondary filter, so the toolbar stays calm. */
export default function ContactsFilterMenu({ groups, onChange, onClear, title = "Filter contacts" }: {
  groups: FilterGroup[]; onChange: (key: string, value: string) => void; onClear: () => void;
  /** The panel's heading, e.g. "Filter deals". */
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const activeCount = groups.filter((group) => group.value).length;

  useEffect(() => {
    if (!open) return;
    // FilterSelect renders its option list into <body> (a portal), so a tap on an option is outside
    // rootRef. Without this check the whole sheet closed on mousedown and the option never applied.
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Element;
      if (rootRef.current?.contains(target)) return;
      if (target.closest?.('[role="listbox"]')) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("mousedown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((previous) => !previous)} leadingIcon={<UiIcon name="filter" />} className="relative max-sm:size-11 max-sm:px-0!">
        <span className="max-sm:sr-only">Filter</span>
        {activeCount > 0 && <span className="flex h-5 max-sm:absolute max-sm:-right-1.5 max-sm:-top-1.5 min-w-5 items-center justify-center rounded-full bg-brand-gradient px-1.5 text-[11px] font-semibold text-white">{activeCount}</span>}
      </Button>

      {open && (
        // Phones: a full-screen sheet that scrolls, so the nested option lists are never clipped.
        // Wider screens: a panel under the button.
        <div role="dialog" aria-label={title} className="fixed inset-0 z-[1100] overflow-y-auto bg-white p-5 sm:absolute sm:inset-auto sm:right-0 sm:z-30 sm:mt-2 sm:top-full sm:w-[min(640px,calc(100vw-2rem))] sm:overflow-visible sm:rounded-card sm:border sm:border-navy-200 sm:shadow-lg">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-navy-900">{title}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close filters"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-navy-100 hover:text-navy-800"
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            {groups.map((group) => (
              <div key={group.key}>
                <span className="mb-1.5 block text-xs font-semibold text-navy-500">{group.label}</span>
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
            <button type="button" onClick={onClear} disabled={activeCount === 0} className="text-sm font-semibold text-navy-500 transition-colors hover:text-navy-800 disabled:opacity-40">
              Reset all
            </button>
            <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
          </div>
        </div>
      )}
    </div>
  );
}
