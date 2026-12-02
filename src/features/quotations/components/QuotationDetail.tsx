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
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;
const DANGER = `${BUTTON} border border-red-200 bg-white text-[#B42323] hover:bg-[#FDECEC]`;

export function QuotationDetail({ quote, onReload, basePath }: Props) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = useState(false);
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

  async function handleDelete() {
    if (!confirm("Delete this draft quote? This cannot be undone.")) return;
    const ok = await softDelete(quote.id);
    if (ok) router.push(basePath);
  }

  const DL = "flex flex-col gap-0.5";
  const DT = "text-xs font-medium text-[#6B7080]";
  const DD = "text-sm font-semibold text-[#1A1C21]";

  return (
    <div className="space-y-6">
      {toast && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{toast}</p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {/* Header meta row */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#E5E7EA] bg-white p-5">
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-5">
          <div className={DL}>
            <dt className={DT}>Quote #</dt>
            <dd className={`${DD} font-mono`}>{quote.quote_no}</dd>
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
                <a href={`/dashboard/sales/${quote.sale_id}`} className="text-[#0E4D3A] hover:underline">View sale →</a>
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

      {/* Reject reason dialog */}
      {rejectOpen && (
        <div role="dialog" aria-modal="true" aria-label="Reject quote" className="rounded-xl border border-[#E5E7EA] bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-[#1A1C21]">Reject reason</h3>
          <textarea
            className="mb-4 min-h-[80px] w-full rounded-lg border border-[#E5E7EA] bg-white px-3 py-2 text-sm text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15"
            placeholder="Why is the customer rejecting this quote?"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            autoFocus
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setRejectOpen(false); setRejectReason(""); }} className={GHOST}>Cancel</button>
            <button type="button" onClick={handleReject} disabled={loading || !rejectReason.trim()} className={DANGER}>Confirm rejection</button>
          </div>
        </div>
      )}

      {/* Reject reason display */}
      {quote.reject_reason && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-xs font-semibold text-[#B42323]">Rejection reason</p>
          <p className="mt-1 text-sm text-[#1A1C21]">{quote.reject_reason}</p>
        </div>
      )}

      {/* Notes */}
      {quote.notes && (
        <div className="rounded-xl border border-[#E5E7EA] bg-white px-5 py-4">
          <p className="mb-1 text-xs font-semibold text-[#6B7080]">Notes</p>
          <p className="text-sm text-[#1A1C21] whitespace-pre-wrap">{quote.notes}</p>
        </div>
      )}

      {/* Line items */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-[#1A1C21]">Line items</h3>
        <QuoteLineItems readOnly items={quote.items} />
      </div>
    </div>
  );
}
