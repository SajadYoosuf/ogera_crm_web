"use client";

import { pageItems } from "@/lib/shared/pagination";
import { cn } from "./cn";

const STEP = "tap-square flex size-11 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:pointer-events-none disabled:opacity-40 sm:size-8";

/**
 * The list footer used on every table: "Showing 1–20 of 212 leads" on the left, page buttons on the right.
 * Buttons are 44px on touch screens and 32px from `sm` up. On phones only the arrows and the current
 * page show, so the row never wraps at 280px.
 */
export function Pager({ page, pageSize, total, noun, onPage, label, className }: {
  page: number;
  pageSize: number;
  total: number;
  /** Plural noun for the summary, e.g. "tickets". */
  noun: string;
  onPage: (page: number) => void;
  /** Accessible name for the nav, e.g. "Tickets pagination". */
  label: string;
  className?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <nav aria-label={label} className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5", className)}>
      <p className="text-sm text-navy-500">
        Showing <span className="font-medium text-navy-800 tabular-nums">{start}–{end}</span> of <span className="font-medium text-navy-800 tabular-nums">{total.toLocaleString()}</span> {noun}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page" className={STEP}>
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          {pageItems(page, pages).map((item, index) => item === "…"
            ? <span key={`gap-${index}`} aria-hidden="true" className="hidden px-1 text-navy-400 sm:inline">…</span>
            : (
              <button key={item} type="button" onClick={() => onPage(item)} aria-current={item === page ? "page" : undefined} aria-label={`Page ${item}`}
                className={cn("tap-square size-11 items-center justify-center rounded-[10px] text-[13px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:flex sm:size-8",
                  item === page ? "flex bg-brand-gradient font-semibold text-white shadow-brand" : "hidden text-navy-600 hover:bg-white hover:text-navy-900 hover:shadow-card")}>
                {item}
              </button>
            ))}
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page" className={STEP}>
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      )}
    </nav>
  );
}
