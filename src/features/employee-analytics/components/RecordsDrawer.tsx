"use client";

/** The rows behind a number. Opens from any figure on Employee 360, so "12 overdue" is one tap from the twelve follow-ups. */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { formatDateTime } from "@/features/reports/format";
import type { PeriodQuery } from "@/features/performance-analytics/types";
import { getRecords } from "../api/employeeAnalytics";
import { formatValue, recordHref } from "../kpi";
import type { RecordRow } from "../types";
import { Note } from "./ui";

const PAGE = 25;

export default function RecordsDrawer({ employeeId, kind, label, period, onClose }: { employeeId: number; kind: string; label: string; period: PeriodQuery; onClose: () => void }) {
  const { token } = useAuth();
  const [items, setItems] = useState<RecordRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const periodKey = `${period.period}|${period.from ?? ""}|${period.to ?? ""}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      getRecords(token, employeeId, kind, period, page * PAGE, PAGE)
        .then((d) => { if (!cancelled) { setItems((prev) => (page === 0 ? d.items : [...prev, ...d.items])); setTotal(d.total); setError(null); } })
        .catch((e: unknown) => { if (!cancelled) setError(e instanceof ApiError ? e.message : "Something went wrong."); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // `period` is rebuilt by the parent; periodKey says when it really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, employeeId, kind, periodKey, page, reloadKey]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-labelledby="records-title" onClick={(e) => e.stopPropagation()}
        className="flex h-dvh w-full max-w-[480px] flex-col bg-white shadow-xl">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E6EBE8] px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2 id="records-title" className="truncate font-['Sora',system-ui,sans-serif] text-[17px] font-bold text-[#0E4D3A]">{label}</h2>
            <p className="mt-0.5 text-xs text-[#8A8F9C]">{loading && items.length === 0 ? "Loading" : `${total.toLocaleString("en-IN")} ${total === 1 ? "record" : "records"}`}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E6EBE8] text-[#3A3E4A] hover:bg-[#F4FBF7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
          {error ? (
            <div role="alert" className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-[#B42323]">
              {error} <button type="button" className="ml-2 min-h-11 font-semibold underline" onClick={() => setReloadKey((n) => n + 1)}>Try again</button>
            </div>
          ) : null}
          {!error && !loading && items.length === 0 ? <Note>No records for this period.</Note> : null}
          <ul className="divide-y divide-[#EEF1EF]">
            {items.map((r) => {
              const href = recordHref(r);
              const body = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#1A1C21]">{r.title}</span>
                    <span className="block truncate text-xs text-[#6B7080]">{[r.subtitle, r.status].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    {r.amount ? <span className="block text-sm font-semibold tabular-nums text-[#1A1C21]">{formatValue(r.amount, "money")}</span> : null}
                    <span className="block text-[11.5px] text-[#8A8F9C]">{formatDateTime(r.at)}</span>
                  </span>
                </>
              );
              return (
                <li key={`${r.type}-${r.id}`}>
                  {href ? <Link href={href} className="flex min-h-14 items-center gap-3 py-2 hover:bg-[#F7F9F8] focus-visible:outline-2 focus-visible:outline-[#0E4D3A]">{body}</Link> : <div className="flex min-h-14 items-center gap-3 py-2">{body}</div>}
                </li>
              );
            })}
          </ul>
          {loading && items.length > 0 ? <p className="py-3 text-center text-xs text-[#8A8F9C]">Loading more</p> : null}
          {!loading && items.length < total ? (
            <button type="button" onClick={() => setPage((p) => p + 1)} className="mt-3 min-h-11 w-full rounded-full border border-[#E6EBE8] bg-white text-[13px] font-semibold text-[#0E4D3A] hover:bg-[#F4FBF7]">
              Show more ({total - items.length} left)
            </button>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
