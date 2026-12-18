"use client";

import { pageItems } from "@/lib/shared/pagination";
import { GHOST } from "./ReportFilterBar";

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FDECEC] p-4 text-sm text-[#B42323] ring-1 ring-[#F2C4C4]">
      <span>{message}</span>
      {onRetry ? <button type="button" className="font-semibold underline" onClick={onRetry}>Try again</button> : null}
    </div>
  );
}

export function EmptyState({ title, hint, onReset }: { title: string; hint: string; onReset?: () => void }) {
  return (
    <div className="rounded-3xl bg-white p-10 text-center border border-dashed border-[#C9D8CF]">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E7F5EE] text-[#0E7A4F]" aria-hidden="true">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16v12H5.2L4 17.2zM8 9h8M8 12h5" /></svg>
      </span>
      <p className="mt-3 text-sm font-semibold text-[#1A1C21]">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-xs text-[#6B7080]">{hint}</p>
      {onReset ? <button type="button" className={`${GHOST} mt-4`} onClick={onReset}>Reset filters</button> : null}
    </div>
  );
}

export function ResultsHeader({ title, first, last, total }: { title: string; first: number; last: number; total: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-['Sora',system-ui,sans-serif] text-[17px] font-bold tracking-[-0.01em] text-[#0B3D2E]">{title}</h2>
      {total > 0 ? (
        <p className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#6B7080] ring-1 ring-[#DCE6E0]">
          Showing {first}–{last} of {total.toLocaleString("en-IN")}
        </p>
      ) : null}
    </div>
  );
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
      <button type="button" className={GHOST} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      {pageItems(page, pages).map((item, i) =>
        item === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-[#9AA0AC]" aria-hidden="true">…</span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? "page" : undefined}
            onClick={() => onPage(item)}
            className={`hidden h-10 min-w-10 rounded-xl px-2 text-sm font-semibold sm:inline-flex sm:items-center sm:justify-center ${item === page ? "bg-[#0B3D2E] text-white" : "bg-white text-[#3A3E4A] ring-1 ring-[#DEE1E5] hover:bg-[#F3F6F4]"}`}
          >
            {item}
          </button>
        ),
      )}
      <span className="px-2 text-xs text-[#6B7080] sm:hidden">Page {page} of {pages}</span>
      <button type="button" className={GHOST} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export function RowSkeleton() {
  return <div className="space-y-3" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />)}</div>;
}
