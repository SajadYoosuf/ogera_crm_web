"use client";

/** The pieces of the targets screen: one person's row, the page footer and the save bar. */

import Link from "next/link";
import { pageItems } from "@/lib/shared/pagination";
import { formatValue } from "../kpi";
import type { Person } from "../targetList";
import type { Kind } from "../types";
import { Meter } from "./charts";
import { Avatar } from "./ui";

const PACE_TEXT = { done: "Target met", ahead: "Ahead", on_track: "On pace", behind: "Behind" } as const;
const PILL = "min-h-11 rounded-full border border-[#E6EBE8] bg-white text-[13px] font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7] disabled:opacity-40";

export function TargetRow({ person, metric, kind, label, value, changed, onChange, href }: {
  person: Person; metric: string; kind: Kind; label: string; value: string; changed: boolean; onChange: (value: string) => void; href: string;
}) {
  const progress = person.progress.find((x) => x.metric === metric);
  const id = `t-${person.id}-${metric}`;
  return (
    <li className="grid min-w-0 gap-x-5 gap-y-2.5 py-3.5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,13rem)_minmax(0,1.6fr)] md:items-center">
      <Link href={href} className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
        <Avatar name={person.name} size={34} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-[#1A1C21]">{person.name}</span>
          <span className="block truncate text-xs text-[#8A8F9C]">{person.role_name}</span>
        </span>
      </Link>
      <div className="min-w-0">
        <label htmlFor={id} className="sr-only">{label} target for {person.name}</label>
        <span className={`flex items-center rounded-xl border bg-white focus-within:border-[#0E7A4F] ${changed ? "border-[#0E7A4F] bg-[#F4FBF7]" : "border-[#DEE1E5]"}`}>
          {kind === "money" ? <span aria-hidden className="pl-3 text-sm text-[#6B7080]">₹</span> : null}
          <input id={id} inputMode="decimal" autoComplete="off" placeholder="No target" value={value} onChange={(e) => onChange(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-xl bg-transparent px-3 text-base tabular-nums text-[#1A1C21] outline-none" />
        </span>
      </div>
      <div className="min-w-0">
        {progress ? (
          <>
            <Meter percent={progress.percent} expected={progress.expected_percent} tone={progress.pace} />
            <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-[12px] text-[#6B7080]">
              <span>{formatValue(progress.achieved, kind)} of {formatValue(progress.target, kind)}</span>
              <span className={`font-semibold ${progress.pace === "behind" ? "text-[#9A5B00]" : "text-[#157A44]"}`}>{PACE_TEXT[progress.pace]}</span>
            </p>
          </>
        ) : <p className="text-xs text-[#9AA1AC]">{changed ? "Save to start tracking" : "Not tracked"}</p>}
      </div>
    </li>
  );
}

export function Pager({ page, pages, from, to, total, onPage }: { page: number; pages: number; from: number; to: number; total: number; onPage: (page: number) => void }) {
  return (
    <nav aria-label="Pages" className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-[#EEF1EF] pt-3">
      <p className="text-xs text-[#6B7080]">{from} to {to} of {total}</p>
      {pages > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)} className={`${PILL} px-4`}>Previous</button>
          {/* Numbers are for wider screens; a phone gets the count between the two buttons. */}
          <span className="px-2 text-[13px] tabular-nums text-[#3A3E4A] sm:hidden">{page} / {pages}</span>
          {pageItems(page, pages).map((n, i) => (n === "…"
            ? <span key={`gap${i}`} className="hidden px-1 text-[#8A8F9C] sm:inline">…</span>
            : <button key={n} type="button" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}
                className={`${PILL} hidden min-w-11 px-3 tabular-nums sm:inline-block ${n === page ? "border-[#0E7A4F]! bg-[#EAF5EF]! text-[#0E4D3A]" : ""}`}>{n}</button>))}
          <button type="button" disabled={page === pages} onClick={() => onPage(page + 1)} className={`${PILL} px-4`}>Next</button>
        </div>
      ) : null}
    </nav>
  );
}

export function SaveBar({ dirty, saving, message, onSave, onDiscard }: {
  dirty: number; saving: boolean; message: { tone: "ok" | "error"; text: string } | null; onSave: () => void; onDiscard: () => void;
}) {
  return (
    <div className="sticky bottom-0 z-10 flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DEE1E5] bg-white px-4 py-3" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
      <p role="status" className={`min-w-0 text-sm ${message?.tone === "error" ? "text-[#B42323]" : message ? "text-[#157A44]" : "text-[#6B7080]"}`}>
        {message?.text ?? (dirty ? `${dirty} unsaved ${dirty === 1 ? "change" : "changes"}` : "No changes yet")}
      </p>
      <div className="ml-auto flex gap-2">
        {dirty ? <button type="button" onClick={onDiscard} disabled={saving} className={`${PILL} px-4`}>Discard</button> : null}
        <button type="button" onClick={onSave} disabled={saving || dirty === 0} className="min-h-11 rounded-full bg-[#0E7A4F] px-6 text-[13.5px] font-semibold text-white hover:bg-[#0E6B45] disabled:opacity-50">
          {saving ? "Saving" : dirty ? `Save ${dirty} ${dirty === 1 ? "change" : "changes"}` : "Save targets"}
        </button>
      </div>
    </div>
  );
}
