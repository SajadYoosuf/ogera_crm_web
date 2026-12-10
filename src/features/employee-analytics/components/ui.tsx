"use client";

/** Small building blocks used across Employee Analytics. */

import type { ReactNode } from "react";
import { initials } from "@/lib/shared/format";
import { describeDelta, FLAG_STYLE } from "../kpi";
import type { Better, Cell, Flag, Kind } from "../types";

const DELTA_STYLE = {
  good: "bg-[#DCF5E6] text-[#157A44]",
  bad: "bg-[#FDECEC] text-[#B42323]",
  flat: "bg-[#F0F3F1] text-[#5F6672]",
  new: "bg-[#E6EEF9] text-[#1565D8]",
} as const;

export function Delta({ cell, kind, better }: { cell: Pick<Cell, "delta" | "delta_pct">; kind: Kind; better: Better }) {
  const d = describeDelta(cell, kind, better);
  if (!d) return <span className="text-[11.5px] text-[#8A8F9C]">No earlier data</span>;
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${DELTA_STYLE[d.tone]}`}>{d.text}</span>;
}

export function FlagPill({ flag }: { flag: Flag }) {
  const s = FLAG_STYLE[flag.tone];
  return (
    <span title={flag.detail} className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold" style={{ background: s.bg, color: s.fg }}>
      <i className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: s.dot }} aria-hidden="true" />
      <span className="truncate">{flag.title}</span>
    </span>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-full bg-[#E7F5EE] font-['Sora',system-ui,sans-serif] font-semibold text-[#0E4D3A]" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

export function Card({ title, hint, action, className = "", children }: { title?: string; hint?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-[20px] border border-[#E6EBE8] bg-white p-4 sm:p-5 ${className}`}>
      {title ? (
        <header className="mb-4 flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h2 className="font-['Sora',system-ui,sans-serif] text-[15px] font-semibold text-[#1A1C21]">{title}</h2>
            {hint ? <p className="mt-0.5 text-xs text-[#8A8F9C]">{hint}</p> : null}
          </div>
          {action}
        </header>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-[#F7F9F8] px-4 py-6 text-center text-sm text-[#6B7080]">{children}</p>;
}

export function Banner({ message, retryable, onRetry, stale }: { message: string; retryable: boolean; onRetry: () => void; stale: boolean }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42323] ring-1 ring-[#F5C2C2]">
      <span className="min-w-0 break-words">{message}{stale ? " Showing the last data that loaded." : ""}</span>
      {retryable ? <button type="button" onClick={onRetry} className="min-h-11 rounded-full bg-white px-4 font-semibold ring-1 ring-[#F5C2C2] hover:bg-[#FFF5F5]">Try again</button> : null}
    </div>
  );
}

export function Skeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-12 animate-pulse rounded-2xl border border-[#E6EBE8] bg-white" />)}
    </div>
  );
}

/** A number that opens the rows behind it. Plain text when there is nothing to open. */
export function DrillValue({ text, onOpen, label }: { text: string; onOpen?: () => void; label: string }) {
  if (!onOpen) return <span>{text}</span>;
  return (
    <button type="button" onClick={onOpen} aria-label={`${label}: ${text}. Show the records`}
      className="-mx-1 min-h-8 rounded-md px-1 text-left font-semibold underline decoration-[#C9D6CF] decoration-1 underline-offset-4 hover:decoration-[#0E7A4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
      {text}
    </button>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#F7F9F8] p-3">
      <p className="truncate text-xs text-[#6B7080]">{label}</p>
      <p className="mt-1 truncate font-['Sora',system-ui,sans-serif] text-[22px] font-bold leading-none tabular-nums text-[#1A1C21]">{value}</p>
      {sub ? <p className="mt-1 truncate text-[11.5px] text-[#8A8F9C]">{sub}</p> : null}
    </div>
  );
}
