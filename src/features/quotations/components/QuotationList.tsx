"use client";

/**
 * QuotationList — paginated table of quotes with status badge and actions.
 * Used on /dashboard/quotations (all quotes) and on the per-contact quotations tab.
 */

import Link from "next/link";
import { formatDate, formatRupees } from "@/lib/shared/format";
import Spinner from "@/components/Spinner";
import { useQuotations } from "../hooks/useQuotations";
import { QuoteStatusBadge } from "./QuoteStatusBadge";
import type { QuotationListQuery } from "../api/quotations";
import type { QuoteStatus } from "../types";

const QUOTE_PAGE_SIZES = [10, 20, 50] as const;

type Props = {
  /** Pre-filter to a contact's quotes (omit for the global list). */
  contactId?: number;
  /** Href for the "New quote" button; omit to hide it. */
  newHref?: string;
};

export function QuotationList({ contactId, newHref }: Props) {
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState<10 | 20 | 50>(10);
  const [status, setStatus] = React.useState<QuoteStatus | "">("");

  const query: QuotationListQuery = { page, limit, ...(contactId ? { contact_id: contactId } : {}), ...(status ? { status } : {}) };
  const { data, loading, error, reload } = useQuotations(query);

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / limit));

  const BUTTON =
    "inline-flex h-9 items-center justify-center rounded-lg px-3.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40";
  const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
  const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;
  const FIELD =
    "h-9 rounded-lg border border-[#E5E7EA] bg-white px-3 text-sm text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#3A3E4A]">
            Status
            <select value={status} onChange={(e) => { setStatus(e.target.value as QuoteStatus | ""); setPage(1); }} className={FIELD}>
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
              <option value="expired">Expired</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#3A3E4A]">
            Per page
            <select value={limit} onChange={(e) => { setLimit(Number(e.target.value) as 10 | 20 | 50); setPage(1); }} className={FIELD}>
              {QUOTE_PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={reload} className={GHOST} aria-label="Refresh">
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M23 4v6h-6M1 20v-6h6" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </button>
          {newHref && <Link href={newHref} className={PRIMARY}>New quote</Link>}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="overflow-x-auto rounded-xl border border-[#E5E7EA] bg-white">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E5E7EA] bg-[#F4FBF7] text-xs font-semibold text-[#3A3E4A]">
              <th className="px-4 py-3 text-left">Quote #</th>
              {!contactId && <th className="px-4 py-3 text-left">Contact</th>}
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-left">Valid until</th>
              <th className="px-4 py-3 text-left">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F4]">
            {loading && (
              <tr>
                <td colSpan={contactId ? 6 : 7} className="px-4 py-10 text-center">
                  <Spinner size="md" className="mx-auto" />
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={contactId ? 6 : 7} className="px-4 py-10 text-center text-sm text-[#6B7080]">
                  No quotations found.
                </td>
              </tr>
            )}
            {!loading && rows.map((q) => {
              const detailHref = contactId
                ? `/dashboard/contacts/${contactId}/quotations/${q.id}`
                : `/dashboard/contacts/${q.contact_id}/quotations/${q.id}`;
              return (
                <tr key={q.id} className="hover:bg-[#F8FDFB] transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1A1C21]">{q.quote_no}</td>
                  {!contactId && <td className="px-4 py-3 text-[#1A1C21]">{q.contact_name}</td>}
                  <td className="px-4 py-3"><QuoteStatusBadge status={q.status} /></td>
                  <td className="px-4 py-3 text-right font-semibold text-[#1A1C21]">{formatRupees(q.total_amount)}</td>
                  <td className="px-4 py-3 text-[#3A3E4A]">{q.valid_until ? formatDate(q.valid_until) : "—"}</td>
                  <td className="px-4 py-3 text-[#6B7080]">{formatDate(q.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={detailHref} className="text-xs font-semibold text-[#0E4D3A] hover:underline">View</Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-4 text-sm text-[#6B7080]">
          <span>{total > 0 ? `${(page - 1) * limit + 1}–${Math.min(total, page * limit)} of ${total}` : "0 results"}</span>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className={GHOST}>Prev</button>
            <span className="px-2 font-semibold text-[#1A1C21]">{page} / {pageCount}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page >= pageCount} className={GHOST}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

// React import needed for useState (this is a client component).
import React from "react";
