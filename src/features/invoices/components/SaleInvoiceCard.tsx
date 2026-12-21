"use client";

/**
 * The "Invoice" card on the sale page (features/sales/SaleDetailView.tsx).
 *
 *   • The sale already has a live invoice (draft or issued): a link to it.
 *   • It has none and the user holds invoices:create: "Create invoice" starts a draft and opens it.
 *   • Cancelled sales cannot be invoiced, so the button is not offered.
 *
 * The sale detail response does not carry its invoice, so this reads GET /invoices?sale_id=…&limit=5 and takes the
 * first one that is not void. The server still refuses a second live invoice for the same sale.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCanDo } from "@/hooks/usePermission";
import { ApiError } from "@/lib/api/auth";
import { formatRupees } from "@/lib/shared/format";
import type { OrderStatus } from "@/features/sales/types";
import { createInvoiceDraft, listInvoices } from "../api/invoices";
import type { InvoiceListItem } from "../types";
import { InvoiceStatusBadge, invoiceNumberLabel } from "./InvoiceBadges";

const BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const CARD = "rounded-xl border border-[#E5E7EA] bg-white p-4 sm:p-5";

type Lookup = { saleId: number; invoice: InvoiceListItem | null };

export default function SaleInvoiceCard({ token, saleId, orderStatus }: { token: string; saleId: number; orderStatus: OrderStatus }) {
  const router = useRouter();
  const can = useCanDo();
  const canRead = can("invoices", "read");
  const canCreate = can("invoices", "create");

  // Keyed by sale, so a stale answer for another sale is never shown.
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let cancelled = false;
    listInvoices(token, { sale_id: saleId, limit: 5 })
      .then((result) => {
        if (!cancelled) setLookup({ saleId, invoice: result.items.find((item) => item.status !== "void") ?? null });
      })
      .catch(() => {
        // Without the lookup the card still offers "Create invoice"; the server refuses a duplicate.
        if (!cancelled) setLookup({ saleId, invoice: null });
      });
    return () => {
      cancelled = true;
    };
  }, [token, saleId, canRead]);

  const loaded = !canRead || lookup?.saleId === saleId;
  const existing = lookup?.saleId === saleId ? lookup.invoice : null;
  const offerCreate = canCreate && orderStatus !== "cancelled" && !existing;

  if (!existing && !offerCreate) return null;

  async function create() {
    setCreating(true);
    setError(null);
    try {
      const draft = await createInvoiceDraft(token, saleId);
      router.push(`/dashboard/invoices/${draft.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the invoice. Please try again.");
      setCreating(false);
    }
  }

  return (
    <section className={CARD} aria-labelledby="sale-invoice">
      <h2 id="sale-invoice" className="text-sm font-semibold text-[#1A1C21]">Invoice</h2>
      {!loaded ? (
        <div className="mt-3 h-10 animate-pulse rounded-lg bg-[#EEF2F0]" role="status" aria-label="Loading invoice" />
      ) : existing ? (
        <Link
          href={`/dashboard/invoices/${existing.id}`}
          className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EA] px-3 py-2.5 text-sm hover:bg-[#F4FBF7]"
        >
          <span className="min-w-0">
            <span className="block font-semibold text-[#0E4D3A]">{existing.status === "draft" ? "Draft invoice" : invoiceNumberLabel(existing)}</span>
            <span className="block text-xs text-[#5B5F6B]">{formatRupees(existing.total_amount)}</span>
          </span>
          <InvoiceStatusBadge invoice={existing} />
        </Link>
      ) : (
        <>
          <p className="mt-1 text-xs text-[#5B5F6B]">No invoice yet. Start a draft from this sale, check it, then issue it.</p>
          <button type="button" className={`${PRIMARY} mt-3`} disabled={creating} onClick={() => void create()}>
            {creating ? "Creating…" : "Create invoice"}
          </button>
          {error && <p role="alert" className="mt-2 text-xs font-medium text-[#B42318]">{error}</p>}
        </>
      )}
    </section>
  );
}
