"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";

export type FilterOption = { value: string; label: string; count?: number; dot?: string };

function Icon({ children, className = "w-4 h-4" }: { children: ReactNode; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

/**
 * Styled single-select dropdown (native <select> popups can't be themed).
 * `clearable`: with no option chosen the button shows only the label, and picking the chosen option again clears it (value "").
 */
export default function FilterSelect({ label, value, onChange, options, icon, className = "w-full sm:w-60", compact = false, hideLabel = false, clearable = false, fit = false, plain = false }: {
  label: string; value: string; onChange: (value: string) => void; options: FilterOption[]; icon?: ReactNode; className?: string; compact?: boolean; hideLabel?: boolean; clearable?: boolean;
  /** Button sized to its content, with no minimum width. 44px tall on touch screens, 36px from sm up. */
  fit?: boolean;
  /** Toolbar look shared with the page tabs and search box: regular weight, muted label, no bold values. */
  plain?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listStyle = useFloatingPopover(open, rootRef, 240);
  const current = clearable && !value ? undefined : options.find((option) => option.value === value) ?? (clearable ? undefined : options[0]);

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

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current ? `${label}: ${current.label}` : label}
        onClick={() => setOpen((previous) => !previous)}
        className={plain
          ? `tap flex min-h-11 w-full items-center justify-between gap-2 whitespace-nowrap rounded-control border bg-white px-3 text-sm text-navy-700 shadow-xs transition-[border-color,box-shadow] hover:border-navy-300 sm:min-h-9 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`
          : fit
          ? `tap flex min-h-11 w-auto items-center gap-1.5 whitespace-nowrap rounded-control border bg-white px-3 text-sm text-navy-700 shadow-xs transition-[border-color,box-shadow] hover:border-navy-300 sm:min-h-9 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`
          : compact
          ? `tap flex min-h-11 w-full min-w-40 items-center justify-between gap-2 rounded-control border bg-white px-3 text-sm shadow-xs transition-[border-color,box-shadow] hover:border-navy-300 sm:min-h-9 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`
          : `tap flex w-full min-h-11 items-center justify-between gap-2 rounded-control border bg-white px-3 text-sm shadow-xs transition-[border-color,box-shadow] hover:border-navy-300 sm:min-h-9 ${open ? "border-brand-600 ring-[3px] ring-brand-600/20" : "border-navy-200"}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {!compact && icon && <span className="text-navy-400"><Icon>{icon}</Icon></span>}
          {!hideLabel && <span className={plain ? "whitespace-nowrap text-navy-500" : compact ? "text-navy-500" : "text-navy-500"}>{label}</span>}
          {current && <span className={`truncate capitalize ${plain ? "text-navy-900" : compact ? "font-medium text-navy-900" : "font-medium text-navy-900"}`}>{current.label}</span>}
        </span>
        <Icon className={`w-4 h-4 shrink-0 text-navy-400 transition-transform ${open ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></Icon>
      </button>

      {open && createPortal(
        <ul ref={listRef} style={listStyle} role="listbox" aria-label={label} className="fixed z-[1100] overflow-y-auto rounded-card border border-navy-200 bg-white p-1.5 shadow-lg">
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => { onChange(clearable && selected ? "" : option.value); setOpen(false); }}
                  className={`tap flex w-full items-center justify-between gap-3 min-h-11 rounded-control px-3 py-2 text-left text-sm capitalize transition-colors sm:min-h-9 ${selected ? "bg-brand-50 font-medium text-navy-900" : "text-navy-700 hover:bg-navy-50"}`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {option.dot && <span className={`h-2 w-2 shrink-0 rounded-full ${option.dot}`} />}
                    <span className="truncate">{option.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {option.count !== undefined && <span className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-medium ${selected ? "bg-brand-100 text-brand-700" : "bg-navy-100 text-navy-500"}`}>{option.count}</span>}
                    {selected && <Icon className="w-4 h-4 text-brand-700"><path d="m5 12.5 4.5 4.5L19 7.5" /></Icon>}
                  </span>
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
