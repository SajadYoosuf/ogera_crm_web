"use client";

/**
 * QuotationList — paginated table of quotes with status pill and actions.
 * Used on /dashboard/quotations (all quotes) and on the per-contact quotations tab.
 */

import Link from "next/link";
import { useState } from "react";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { Card, EmptyState, ErrorState, IconButton, SelectMenu, Skeleton, Table, TableWrap, Td, Th, THead, Tr, buttonClass } from "@/components/ui";
import { useQuotations } from "../hooks/useQuotations";
import { QuoteStatusBadge } from "./QuoteStatusBadge";
import type { QuotationListQuery } from "../api/quotations";
import type { QuoteStatus } from "../types";

const QUOTE_PAGE_SIZES = [10, 20, 50] as const;
const ALL = "__all__";
const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
];

type Props = {
  /** Pre-filter to a contact's quotes (omit for the global list). */
  contactId?: number;
  /** Href for the "New quote" button; omit to hide it. */
  newHref?: string;
};

const PAGER_BUTTON = "flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8";

export function QuotationList({ contactId, newHref }: Props) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<10 | 20 | 50>(10);
  const [status, setStatus] = useState<QuoteStatus | "">("");

  const query: QuotationListQuery = { page, limit, ...(contactId ? { contact_id: contactId } : {}), ...(status ? { status } : {}) };
  const { data, loading, error, reload } = useQuotations(query);

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const columns = contactId ? 6 : 7;

  return (
    <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-navy-500">{data ? <><span className="font-medium text-navy-800">{total.toLocaleString("en-IN")}</span> {status ? "matching quotations" : total === 1 ? "quotation" : "quotations"}</> : "Loading quotations…"}</p>
      {newHref && <Link href={newHref} className={buttonClass("primary")}>New quote</Link>}
    </div>
    <Card padded={false} accent className="overflow-visible">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <SelectMenu aria-label="Status" value={status || ALL} onValueChange={(value) => { setStatus(value === ALL ? "" : (value as QuoteStatus)); setPage(1); }} options={STATUS_OPTIONS} wrapperClassName="w-40" />
          <SelectMenu aria-label="Per page" value={String(limit)} onValueChange={(value) => { setLimit(Number(value) as 10 | 20 | 50); setPage(1); }} options={QUOTE_PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} per page` }))} wrapperClassName="w-36" />
        </div>
        <div className="flex items-center gap-2">
          <IconButton label="Refresh" icon="refresh" variant="secondary" onClick={reload} />
        </div>
      </div>

      {error && <div className="p-4"><ErrorState title="Couldn't load quotations" description={error} onRetry={reload} /></div>}

      {!error && (
        <div className="overflow-hidden rounded-b-card">
          <TableWrap>
            <Table>
              <THead>
                <tr>
                  <Th>Quote #</Th>
                  {!contactId && <Th>Contact</Th>}
                  <Th>Status</Th>
                  <Th align="right">Total</Th>
                  <Th>Valid until</Th>
                  <Th>Created</Th>
                  <Th><span className="sr-only">Actions</span></Th>
                </tr>
              </THead>
              <tbody>
                {loading && !data && Array.from({ length: 5 }, (_, row) => (
                  <tr key={row} className="border-b border-navy-100 last:border-0">
                    <td colSpan={columns} className="px-5 py-3.5"><Skeleton className="h-4 w-full" /></td>
                  </tr>
                ))}
                {(!loading || data) && rows.map((q) => {
                  const detailHref = `/dashboard/contacts/${contactId ?? q.contact_id}/quotations/${q.id}`;
                  return (
                    <Tr key={q.id} interactive>
                      <Td className="whitespace-nowrap font-medium tabular-nums text-navy-900">{q.quote_no}</Td>
                      {!contactId && <Td className="text-navy-900">{q.contact_name}</Td>}
                      <Td><QuoteStatusBadge status={q.status} /></Td>
                      <Td align="right" className="font-medium text-navy-900">{formatRupees(q.total_amount)}</Td>
                      <Td>{q.valid_until ? formatDate(q.valid_until) : "—"}</Td>
                      <Td className="text-navy-500">{formatDate(q.created_at)}</Td>
                      <Td align="right"><Link href={detailHref} className="text-[13px] font-medium text-brand-700 hover:underline">View</Link></Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableWrap>

          {!loading && data && rows.length === 0 && (
            <EmptyState title={status ? "No quotations with this status" : "No quotations yet"} description={status ? "Try another status." : "Quotations you create appear here."} action={newHref && !status ? <Link href={newHref} className={buttonClass("primary")}>New quote</Link> : undefined} />
          )}

          {total > 0 && (
            <nav aria-label="Quotations pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5">
              <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{(page - 1) * limit + 1}–{Math.min(total, page * limit)}</span> of <span className="font-medium text-navy-800">{total}</span></p>
              {pageCount > 1 && (
                <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                  <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className={PAGER_BUTTON}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                  </button>
                  <span className="px-2 text-[13px] tabular-nums text-navy-700"><span className="font-semibold text-navy-900">{page}</span> / {pageCount}</span>
                  <button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))} className={PAGER_BUTTON}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                  </button>
                </div>
              )}
            </nav>
          )}
        </div>
      )}
    </Card>
    </div>
  );
}
