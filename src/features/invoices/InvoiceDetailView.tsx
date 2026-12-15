"use client";

/**
 * /dashboard/invoices/[id]: one invoice. Laid out like the sale page (features/sales/SaleDetailView.tsx):
 * items (with HSN and GST columns on a tax invoice), GST breakup, payments and activity on the left; status,
 * customer, company and branch, totals and the actions on the right.
 *
 * The server decides what the user may do (InvoiceDetail.actions) and checks every change. An invoice outside the
 * user's scope comes back as 404, shown as "not found" so its existence is not revealed.
 */

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { formatDateTimeIst } from "@/features/sales/detail";
import { PAYMENT_METHOD_LABEL } from "@/features/sales/components/paymentLabels";
import { getInvoice } from "./api/invoices";
import { InvoiceDownload } from "./components/InvoiceDownload";
import { InvoiceStatusBadge, TaxInvoiceBadge, invoiceNumberLabel } from "./components/InvoiceBadges";
import { DiscardDraftModal, EditDraftModal, InvoicePaymentModal, IssueInvoiceModal, VoidInvoiceModal } from "./components/InvoiceModals";
import { dueLabel, invoiceHistoryLine } from "./status";
import type { InvoiceDetail } from "./types";

const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;
const DANGER_GHOST = `${BUTTON} border border-[#F2C4C4] bg-white text-[#B42323] hover:bg-[#FDECEC]`;
const CARD = "rounded-xl border border-[#E5E7EA] bg-white p-4 sm:p-5";
const SECTION_TITLE = "text-sm font-semibold text-[#1A1C21]";
const MUTED = "text-xs text-[#5B5F6B]";

type LoadError = { title: string; message: string; retry: boolean };
type Dialog = "edit" | "issue" | "discard" | "payment" | "void" | null;

function describeLoadError(err: unknown): LoadError {
  if (err instanceof ApiError && err.status === 404) {
    return { title: "Invoice not found", message: "This invoice does not exist, or you do not have access to it.", retry: false };
  }
  if (err instanceof ApiError && err.status === 403) {
    return { title: "Not allowed", message: "You do not have permission to view this invoice.", retry: false };
  }
  return { title: "Could not load the invoice", message: err instanceof ApiError ? err.message : "Please try again in a moment.", retry: true };
}

export default function InvoiceDetailView({ invoiceIdParam }: { invoiceIdParam: string }) {
  const { token } = useAuth();
  const invoiceId = Number(invoiceIdParam);
  const idIsValid = Number.isInteger(invoiceId) && invoiceId > 0;

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !idIsValid) return;
    let cancelled = false;
    getInvoice(token, invoiceId)
      .then((data) => {
        if (cancelled) return;
        setInvoice(data);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setInvoice(null);
        setLoadError(describeLoadError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, invoiceId, idIsValid, reloadKey]);

  function applyUpdate(updated: InvoiceDetail, message: string) {
    setInvoice(updated);
    setNotice(message);
  }

  const close = () => setDialog(null);

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={`${PAGE_TOP_BAR_TITLE} gap-3`}>
          <Link href="/dashboard/invoices" className="text-sm font-medium text-[#0E4D3A] hover:underline">← Invoices</Link>
          <h1 className="text-[20px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[24px]">
            {invoice ? (invoice.invoice_no ?? "Draft invoice") : "Invoice"}
          </h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        {!idIsValid && <ErrorPanel title="Invoice not found" message="This invoice does not exist, or you do not have access to it." />}

        {idIsValid && loading && !invoice && (
          <div role="status" aria-label="Loading invoice" className="space-y-4" aria-busy="true">
            <div className="h-24 animate-pulse rounded-xl bg-[#EEF2F0]" />
            <div className="h-48 animate-pulse rounded-xl bg-[#EEF2F0]" />
          </div>
        )}

        {idIsValid && loadError && (
          <ErrorPanel
            title={loadError.title}
            message={loadError.message}
            onRetry={
              loadError.retry
                ? () => {
                    setLoading(true);
                    setReloadKey((key) => key + 1);
                  }
                : undefined
            }
          />
        )}

        {invoice && (
          <>
            {notice && (
              <div role="status" className="flex items-center justify-between rounded-lg border border-[#B7E0C9] bg-[#E6F4EC] px-4 py-3 text-sm text-[#0E4D3A]">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-4">
                <ItemsCard invoice={invoice} />
                {invoice.document_type === "tax_invoice" && invoice.gst && <GstCard gst={invoice.gst} />}
                {invoice.status !== "draft" && <PaymentsCard invoice={invoice} onRecord={() => setDialog("payment")} />}
                <HistoryCard invoice={invoice} />
              </div>

              <aside className="min-w-0 space-y-4 max-lg:-order-1">
                <ActionsCard invoice={invoice} onOpen={setDialog} />
                <SummaryCard invoice={invoice} />
                <TotalsCard invoice={invoice} />
                <CompanyCard invoice={invoice} />
              </aside>
            </div>

            {token && dialog === "edit" && <EditDraftModal token={token} invoice={invoice} onClose={close} onDone={(u) => applyUpdate(u, "Draft saved.")} />}
            {token && dialog === "issue" && <IssueInvoiceModal token={token} invoice={invoice} onClose={close} onDone={(u) => applyUpdate(u, `Issued as ${u.invoice_no}.`)} />}
            {token && dialog === "discard" && <DiscardDraftModal token={token} invoice={invoice} onClose={close} />}
            {token && dialog === "payment" && (
              <InvoicePaymentModal
                token={token}
                invoice={invoice}
                onClose={close}
                onDone={(u) => applyUpdate(u, `Payment recorded. Balance due is now ${formatRupees(u.balance_due)}.`)}
              />
            )}
            {token && dialog === "void" && <VoidInvoiceModal token={token} invoice={invoice} onClose={close} onDone={(u) => applyUpdate(u, `${u.invoice_no ?? "Invoice"} voided.`)} />}
          </>
        )}
      </main>
    </div>
  );
}

// ── Left column ─────────────────────────────────────────────────────────────

function ItemsCard({ invoice }: { invoice: InvoiceDetail }) {
  const isTax = invoice.document_type === "tax_invoice";
  return (
    <section className={CARD} aria-labelledby="invoice-items">
      <h2 id="invoice-items" className={SECTION_TITLE}>Items</h2>
      <p className={`${MUTED} mt-1`}>
        {invoice.status === "draft" ? "Copied from the sale. They are frozen when you issue the invoice." : `This invoice is ${invoice.status}, so its items are locked.`}
      </p>
      <ul className="mt-3 divide-y divide-[#F0F1F3] md:hidden" aria-label="Invoice items">
        {invoice.items.map((item) => (
          <li key={item.id} className="py-2.5 text-sm">
            <p className="font-medium text-[#1A1C21]">{item.product_name}</p>
            {isTax && (
              <p className={MUTED}>
                HSN {item.hsn_code ?? "—"} · GST {item.gst_rate ? `${Number(item.gst_rate)}%` : "—"}
              </p>
            )}
            <p className="mt-0.5 flex items-center justify-between gap-3 text-xs text-[#5B5F6B]">
              <span className="tabular-nums">
                {item.quantity} × {formatRupees(item.unit_price)}
                {Number(item.discount) > 0 ? ` · discount ${formatRupees(item.discount)}` : ""}
              </span>
              <span className="font-semibold tabular-nums text-[#1A1C21]">{formatRupees(item.line_total)}</span>
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className={`w-full text-left text-sm ${isTax ? "min-w-[760px]" : "min-w-[520px]"}`} aria-label="Invoice items">
          <thead>
            <tr className="border-b border-[#E5E7EA] text-xs text-[#5B5F6B]">
              <th className="py-2 pr-3 font-medium">Item</th>
              {isTax && <th className="py-2 pr-3 font-medium">HSN</th>}
              <th className="py-2 pr-3 text-right font-medium">Qty</th>
              <th className="py-2 pr-3 text-right font-medium">Unit price</th>
              <th className="py-2 pr-3 text-right font-medium">Discount</th>
              {isTax && <th className="py-2 pr-3 text-right font-medium">GST</th>}
              {isTax && <th className="py-2 pr-3 text-right font-medium">Taxable</th>}
              {isTax && <th className="py-2 pr-3 text-right font-medium">CGST</th>}
              {isTax && <th className="py-2 pr-3 text-right font-medium">SGST</th>}
              <th className="py-2 text-right font-medium">Line total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id} className="border-b border-[#F0F1F3] text-[#1A1C21]">
                <td className="py-2 pr-3">{item.product_name}</td>
                {isTax && <td className="py-2 pr-3 text-[#5B5F6B]">{item.hsn_code ?? "—"}</td>}
                <td className="py-2 pr-3 text-right tabular-nums">{item.quantity}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.unit_price)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.discount)}</td>
                {isTax && <td className="py-2 pr-3 text-right tabular-nums">{item.gst_rate ? `${Number(item.gst_rate)}%` : "—"}</td>}
                {isTax && <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.taxable_value)}</td>}
                {isTax && <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.cgst)}</td>}
                {isTax && <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.sgst)}</td>}
                <td className="py-2 text-right tabular-nums">{formatRupees(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GstCard({ gst }: { gst: NonNullable<InvoiceDetail["gst"]> }) {
  return (
    <section className={CARD} aria-labelledby="invoice-gst">
      <h2 id="invoice-gst" className={SECTION_TITLE}>GST summary</h2>
      <p className={`${MUTED} mt-1`}>Prices include GST. Supply within the state, so tax is split into CGST and SGST.</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-sm tabular-nums" aria-label="GST by rate">
          <thead>
            <tr className="border-b border-[#E5E7EA] text-xs text-[#5B5F6B]">
              <th className="py-2 pr-3 font-medium">Rate</th>
              <th className="py-2 pr-3 text-right font-medium">Taxable value</th>
              <th className="py-2 pr-3 text-right font-medium">CGST</th>
              <th className="py-2 text-right font-medium">SGST</th>
            </tr>
          </thead>
          <tbody>
            {gst.rates.map((row) => (
              <tr key={row.rate} className="border-b border-[#F0F1F3] text-[#1A1C21]">
                <td className="py-2 pr-3">{Number(row.rate)}%</td>
                <td className="py-2 pr-3 text-right">{formatRupees(row.taxable_value)}</td>
                <td className="py-2 pr-3 text-right">{formatRupees(row.cgst)}</td>
                <td className="py-2 text-right">{formatRupees(row.sgst)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-[#1A1C21]">
              <th scope="row" className="py-2 pr-3 text-left">Total</th>
              <td className="py-2 pr-3 text-right">{formatRupees(gst.taxable_total)}</td>
              <td className="py-2 pr-3 text-right">{formatRupees(gst.cgst_total)}</td>
              <td className="py-2 text-right">{formatRupees(gst.sgst_total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function PaymentsCard({ invoice, onRecord }: { invoice: InvoiceDetail; onRecord: () => void }) {
  return (
    <section className={CARD} aria-labelledby="invoice-payments">
      <div className="flex items-center justify-between gap-3">
        <h2 id="invoice-payments" className={SECTION_TITLE}>Payments</h2>
        {invoice.actions.can_record_payment && (
          <button type="button" onClick={onRecord} className={PRIMARY}>Record payment</button>
        )}
      </div>
      {invoice.payments.length === 0 ? (
        <p className={`${MUTED} mt-3`}>No payments yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#F0F1F3]">
          {invoice.payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
              <span className="text-[#5B5F6B]">{formatDateTimeIst(payment.paid_at)}</span>
              <span className="font-semibold tabular-nums text-[#1A1C21]">{formatRupees(payment.amount)}</span>
              <span className="text-[#3A3E4A]">
                {PAYMENT_METHOD_LABEL[payment.method]}
                {payment.method === "other" && payment.other_note ? ` (${payment.other_note})` : ""}
                {payment.reference ? ` · ${payment.reference}` : ""}
              </span>
              <span className={MUTED}>by {payment.recorded_by?.name ?? "—"}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function HistoryCard({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <section className={CARD} aria-labelledby="invoice-history">
      <h2 id="invoice-history" className={SECTION_TITLE}>Activity</h2>
      {invoice.history.length === 0 ? (
        <p className={`${MUTED} mt-3`}>No activity recorded.</p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {invoice.history.map((row) => (
            <li key={`${row.entity_type}-${row.id}`} className="text-sm">
              <span className="break-words text-[#1A1C21]">{invoiceHistoryLine(row)}</span>
              <span className={`${MUTED} block`}>
                {formatDateTimeIst(row.created_at)}
                {row.actor?.name ? ` · ${row.actor.name}` : ""}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ── Right column ────────────────────────────────────────────────────────────

function ActionsCard({ invoice, onOpen }: { invoice: InvoiceDetail; onOpen: (dialog: Dialog) => void }) {
  const { actions } = invoice;
  const balance = Number(invoice.balance_due) || 0;

  if (invoice.status === "void") {
    return (
      <section className={`${CARD} border-[#F2C4C4]`} aria-labelledby="invoice-actions">
        <h2 id="invoice-actions" className={SECTION_TITLE}>This invoice was voided</h2>
        <p className={`${MUTED} mt-1`}>{invoice.void_reason ? `Reason: ${invoice.void_reason}` : "No reason was recorded."}</p>
        <p className={`${MUTED} mt-1`}>The number {invoice.invoice_no} stays on record. A corrected invoice can be raised from the sale.</p>
        <div className="mt-3 flex flex-col gap-2">
          {invoice.invoice_no && <InvoiceDownload invoiceId={invoice.id} invoiceNo={invoice.invoice_no} className="w-full" />}
          <Link href={`/dashboard/sales/${invoice.sale.id}`} className="text-sm font-semibold text-[#0E4D3A] hover:underline">Open sale {invoice.sale.sale_no}</Link>
        </div>
      </section>
    );
  }

  if (invoice.status === "draft") {
    return (
      <section className={CARD} aria-labelledby="invoice-actions">
        <h2 id="invoice-actions" className={SECTION_TITLE}>Check it, then issue it</h2>
        <p className={`${MUTED} mt-1`}>Add the customer&apos;s GSTIN, address and a due date if you need them. Issuing gives the invoice its number and locks it.</p>
        <div className="mt-3 flex flex-col gap-2">
          {actions.can_issue && <button type="button" className={PRIMARY} onClick={() => onOpen("issue")}>Issue invoice</button>}
          {actions.can_edit && <button type="button" className={GHOST} onClick={() => onOpen("edit")}>Edit draft</button>}
          {actions.can_discard && <button type="button" className={DANGER_GHOST} onClick={() => onOpen("discard")}>Discard draft</button>}
          {!actions.can_issue && !actions.can_edit && !actions.can_discard && <p className={MUTED}>You can view this draft but not change it.</p>}
        </div>
      </section>
    );
  }

  const due = dueLabel(invoice.due_date, balance > 0);
  return (
    <section className={CARD} aria-labelledby="invoice-actions">
      <h2 id="invoice-actions" className={SECTION_TITLE}>{balance > 0 ? `${formatRupees(balance)} still due` : "Paid in full"}</h2>
      <p className={`mt-1 text-xs ${invoice.is_overdue ? "font-semibold text-[#B42323]" : "text-[#5B5F6B]"}`}>
        {balance > 0 ? due || "Record each payment as it comes in." : "Nothing left to collect on this invoice."}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {actions.can_record_payment && balance > 0 && <button type="button" className={PRIMARY} onClick={() => onOpen("payment")}>Record payment</button>}
        {invoice.invoice_no && <InvoiceDownload invoiceId={invoice.id} invoiceNo={invoice.invoice_no} className="w-full" />}
        {actions.can_void && <button type="button" className={DANGER_GHOST} onClick={() => onOpen("void")}>Void invoice</button>}
      </div>
    </section>
  );
}

function SummaryCard({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <section className={CARD} aria-labelledby="invoice-summary">
      <h2 id="invoice-summary" className="sr-only">Invoice summary</h2>
      <div className="flex flex-wrap gap-2">
        <InvoiceStatusBadge invoice={invoice} />
        <TaxInvoiceBadge documentType={invoice.document_type} />
      </div>
      <dl className="mt-4 space-y-2.5 text-sm">
        <Row label="Invoice no.">{invoiceNumberLabel(invoice)}</Row>
        <Row label="Sale">
          <Link href={`/dashboard/sales/${invoice.sale.id}`} className="font-medium text-[#0E4D3A] hover:underline">{invoice.sale.sale_no}</Link>
        </Row>
        <Row label="Issued">{invoice.issue_date ? formatDate(invoice.issue_date) : "Not yet"}</Row>
        <Row label="Due">
          <span className={invoice.is_overdue ? "font-semibold text-[#B42323]" : undefined}>{formatDate(invoice.due_date)}</span>
        </Row>
        <Row label="Customer">
          <span className="font-medium text-[#1A1C21]">{invoice.customer.name ?? "—"}</span>
          {invoice.customer.phone && <span className={`${MUTED} block`}>{invoice.customer.phone}</span>}
        </Row>
        {invoice.customer.address && (
          <Row label="Billing address"><span className="whitespace-pre-wrap break-words">{invoice.customer.address}</span></Row>
        )}
        <Row label="Customer GSTIN">{invoice.customer_gstin ? <span className="break-all font-mono text-[13px]">{invoice.customer_gstin}</span> : "—"}</Row>
        <Row label="Branch">{invoice.branch.name ?? "—"}</Row>
        <Row label="Created by">{invoice.created_by?.name ?? "—"}</Row>
        {invoice.issued_by && <Row label="Issued by">{invoice.issued_by.name ?? "—"}</Row>}
        {invoice.notes && <Row label="Notes"><span className="whitespace-pre-wrap break-words">{invoice.notes}</span></Row>}
      </dl>
    </section>
  );
}

function TotalsCard({ invoice }: { invoice: InvoiceDetail }) {
  const balance = Number(invoice.balance_due) || 0;
  const showBalance = invoice.status === "issued";
  return (
    <section className={CARD} aria-labelledby="invoice-totals">
      <h2 id="invoice-totals" className={SECTION_TITLE}>Totals</h2>
      <dl className="mt-3 space-y-2 text-sm">
        <Row label="Subtotal">{formatRupees(invoice.subtotal)}</Row>
        <Row label="Discount">{formatRupees(invoice.discount_total)}</Row>
        {invoice.document_type === "tax_invoice" && invoice.gst && (
          <>
            <Row label="Taxable value">{formatRupees(invoice.gst.taxable_total)}</Row>
            <Row label="CGST">{formatRupees(invoice.gst.cgst_total)}</Row>
            <Row label="SGST">{formatRupees(invoice.gst.sgst_total)}</Row>
          </>
        )}
        <Row label="Total"><span className="font-semibold">{formatRupees(invoice.total_amount)}</span></Row>
        {showBalance && <Row label="Paid">{formatRupees(invoice.paid_amount)}</Row>}
      </dl>
      {showBalance && (
        <div className={`mt-4 rounded-lg px-4 py-3 ${balance > 0 ? "bg-[#FDECEC]" : "bg-[#E6F4EC]"}`}>
          <p className={MUTED}>{balance > 0 ? "Balance due" : "Settled"}</p>
          <p className={`text-2xl font-bold tabular-nums ${balance > 0 ? "text-[#B42323]" : "text-[#0E4D3A]"}`}>
            {balance > 0 ? formatRupees(invoice.balance_due) : "Paid in full"}
          </p>
        </div>
      )}
    </section>
  );
}

function CompanyCard({ invoice }: { invoice: InvoiceDetail }) {
  const company = invoice.company;
  return (
    <section className={CARD} aria-labelledby="invoice-company">
      <h2 id="invoice-company" className={SECTION_TITLE}>Billed by</h2>
      <dl className="mt-3 space-y-2.5 text-sm">
        <Row label="Company"><span className="font-medium">{company.name}</span></Row>
        {company.address && <Row label="Address"><span className="whitespace-pre-wrap break-words">{company.address}</span></Row>}
        <Row label="GSTIN">{company.gstin ? <span className="break-all font-mono text-[13px]">{company.gstin}</span> : "—"}</Row>
        {company.pan && <Row label="PAN"><span className="font-mono text-[13px]">{company.pan}</span></Row>}
        {company.phone && <Row label="Phone">{company.phone}</Row>}
        {company.email && <Row label="Email"><span className="break-all">{company.email}</span></Row>}
      </dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-xs text-[#5B5F6B]">{label}</dt>
      <dd className="min-w-0 text-right text-[#1A1C21]">{children}</dd>
    </div>
  );
}

function ErrorPanel({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={CARD}>
      <h2 className={SECTION_TITLE}>{title}</h2>
      <p className={`${MUTED} mt-1`}>{message}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {onRetry && <button type="button" className={GHOST} onClick={onRetry}>Try again</button>}
        <Link href="/dashboard/invoices" className="text-sm font-semibold text-[#0E4D3A] hover:underline">Back to invoices</Link>
      </div>
    </div>
  );
}
