"use client";

/**
 * QuotationDetail — read-only detail view of one quote with action buttons.
 *
 * Actions available per status:
 *   draft:    Edit, Mark Sent, Delete
 *   sent:     Mark Accepted, Mark Rejected (opens reason dialog), Download PDF
 *   accepted: Convert to Sale, Download PDF
 *   rejected: (read-only)
 *   expired:  (read-only)
 */

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { Button, Modal, Textarea } from "@/components/ui";
import { QuoteStatusBadge } from "./QuoteStatusBadge";
import { QuoteLineItems } from "./QuoteLineItems";
import { QuotePDFDownload } from "./QuotePDFDownload";
import { useQuoteActions } from "../hooks/useQuoteActions";
import type { QuotationResponse } from "../types";

type Props = {
  quote: QuotationResponse;
  onReload: () => void;
  /** Base path like /dashboard/contacts/42/quotations */
  basePath: string;
};

const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-brand-600/35 disabled:cursor-not-allowed sm:min-h-9";
const PRIMARY = `${BUTTON} border-brand-800/70 bg-brand-gradient text-white shadow-brand hover:brightness-110 disabled:border-navy-100 disabled:bg-none disabled:bg-navy-100 disabled:text-navy-400 disabled:shadow-none`;
const GHOST = `${BUTTON} border-navy-200 bg-white text-navy-800 shadow-card hover:border-navy-300 hover:bg-navy-50 disabled:text-navy-400 disabled:shadow-none`;
const DANGER = `${BUTTON} border-danger-200 bg-white text-danger-600 hover:bg-danger-50 disabled:text-navy-400`;

export function QuotationDetail({ quote, onReload, basePath }: Props) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const { send, accept, reject, convert, softDelete, loading, error, convertResult } =
    useQuoteActions((updated) => {
      onReload();
    });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  async function handleSend() {
    const result = await send(quote.id);
    if (result) showToast("Quote marked as Sent.");
  }

  async function handleAccept() {
    const result = await accept(quote.id);
    if (result) showToast("Quote accepted. Contact moved to Won.");
  }

  async function handleReject() {
    if (!rejectReason.trim()) return;
    const result = await reject(quote.id, rejectReason.trim());
    if (result) {
      setRejectOpen(false);
      setRejectReason("");
      showToast("Quote rejected. Contact returned to Negotiation.");
    }
  }

  async function handleConvert() {
    const result = await convert(quote.id);
    if (result) {
      showToast(`Sale ${result.sale_no} created.`);
      setTimeout(() => router.push(`/dashboard/sales/${result.sale_id}`), 1200);
    }
  }

  function handleDelete() { setDeleteOpen(true); }

  async function confirmDelete() {
    const ok = await softDelete(quote.id);
    setDeleteOpen(false);
    if (ok) router.push(basePath);
  }

  const DL = "flex flex-col gap-0.5";
  const DT = "text-xs font-medium text-navy-500";
  const DD = "text-sm font-medium text-navy-900";

  return (
    <div className="space-y-6">
      {toast && (
        <p role="status" className="rounded-control border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">{toast}</p>
      )}
      {error && (
        <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">{error}</p>
      )}

      {/* Header meta row */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-card border border-navy-200/70 bg-white shadow-card p-5">
        <div className="grid flex-1 grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3 xl:grid-cols-6">
          <div className={DL}>
            <dt className={DT}>Quote #</dt>
            <dd className={`${DD} whitespace-nowrap tabular-nums`}>{quote.quote_no}</dd>
          </div>
          <div className={DL}>
            <dt className={DT}>Status</dt>
            <dd><QuoteStatusBadge status={quote.status} /></dd>
          </div>
          <div className={DL}>
            <dt className={DT}>Contact</dt>
            <dd className={DD}>{quote.contact_name}</dd>
          </div>
          <div className={DL}>
            <dt className={DT}>Created</dt>
            <dd className={DD}>{formatDate(quote.created_at)}</dd>
          </div>
          <div className={DL}>
            <dt className={DT}>Valid until</dt>
            <dd className={DD}>{quote.valid_until ? formatDate(quote.valid_until) : "—"}</dd>
          </div>
          {quote.sent_at && (
            <div className={DL}>
              <dt className={DT}>Sent</dt>
              <dd className={DD}>{formatDate(quote.sent_at)}</dd>
            </div>
          )}
          {quote.accepted_at && (
            <div className={DL}>
              <dt className={DT}>Accepted</dt>
              <dd className={DD}>{formatDate(quote.accepted_at)}</dd>
            </div>
          )}
          {quote.rejected_at && (
            <div className={DL}>
              <dt className={DT}>Rejected</dt>
              <dd className={DD}>{formatDate(quote.rejected_at)}</dd>
            </div>
          )}
          {quote.sale_id && (
            <div className={DL}>
              <dt className={DT}>Sale</dt>
              <dd className={DD}>
                <a href={`/dashboard/sales/${quote.sale_id}`} className="text-brand-700 hover:underline">View sale →</a>
              </dd>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {quote.status === "draft" && (
            <>
              <a href={`${basePath}/${quote.id}/edit`} className={GHOST}>Edit</a>
              <button type="button" onClick={handleSend} disabled={loading} className={PRIMARY}>Mark Sent</button>
              <button type="button" onClick={handleDelete} disabled={loading} className={DANGER}>Delete draft</button>
            </>
          )}
          {quote.status === "sent" && (
            <>
              <QuotePDFDownload quoteId={quote.id} quoteNo={quote.quote_no} />
              <button type="button" onClick={handleAccept} disabled={loading} className={PRIMARY}>Mark Accepted</button>
              <button type="button" onClick={() => setRejectOpen(true)} disabled={loading} className={DANGER}>Mark Rejected</button>
            </>
          )}
          {quote.status === "accepted" && !quote.sale_id && (
            <>
              <QuotePDFDownload quoteId={quote.id} quoteNo={quote.quote_no} />
              <button type="button" onClick={handleConvert} disabled={loading} className={PRIMARY}>Convert to Sale</button>
            </>
          )}
          {quote.status === "accepted" && quote.sale_id && (
            <QuotePDFDownload quoteId={quote.id} quoteNo={quote.quote_no} />
          )}
        </div>
      </div>

      <Modal open={rejectOpen} onClose={() => { setRejectOpen(false); setRejectReason(""); }} busy={loading} size="sm" title="Reject quote" description="Say why the customer is rejecting it, so the reason is on record."
        footer={<><Button disabled={loading} onClick={() => { setRejectOpen(false); setRejectReason(""); }}>Cancel</Button><Button variant="danger" loading={loading} disabled={!rejectReason.trim()} onClick={handleReject}>Confirm rejection</Button></>}>
        <Textarea aria-label="Reject reason" data-autofocus rows={4} placeholder="Why is the customer rejecting this quote?" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} busy={loading} size="sm" title="Delete this draft quote?" description="This cannot be undone."
        footer={<><Button disabled={loading} onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="danger" loading={loading} onClick={() => void confirmDelete()}>Delete draft</Button></>}>
        <span className="sr-only">Choose Delete draft to remove the quote.</span>
      </Modal>

      {/* Reject reason display */}
      {quote.reject_reason && (
        <div className="rounded-xl border border-danger-200 bg-danger-50 px-4 py-3">
          <p className="text-xs font-medium text-danger-600">Rejection reason</p>
          <p className="mt-1 text-sm text-navy-900">{quote.reject_reason}</p>
        </div>
      )}

      {/* Notes */}
      {quote.notes && (
        <div className="rounded-card border border-navy-200/70 bg-white shadow-card px-5 py-4">
          <p className="mb-1 text-xs font-medium text-navy-500">Notes</p>
          <p className="text-sm text-navy-900 whitespace-pre-wrap">{quote.notes}</p>
        </div>
      )}

      {/* Line items */}
      <div>
        <h3 className="mb-3 text-sm font-medium text-navy-900">Line items</h3>
        <QuoteLineItems readOnly items={quote.items} />
      </div>
    </div>
  );
}
