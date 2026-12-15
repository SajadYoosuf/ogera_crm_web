"use client";

/**
 * /dashboard/sales/[id]: one sale. Header, items (read-only here), totals and balance, payments with
 * "Record payment", the order status control and cancel, and the history from record_logs.
 *
 * The server decides what the user may do (SaleDetail.actions) and checks every change. A sale outside
 * the user's scope comes back as 404, shown as "not found" so its existence is not revealed.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { formatRupees } from "@/lib/shared/format";
import { getSale } from "./api/sales";
import { formatDateTimeIst, historyLine } from "./detail";
import { OrderStatusBadge, PaymentStatusBadge, SaleSourceBadge } from "./components/SaleBadges";
import { PAYMENT_METHOD_LABEL } from "./components/paymentLabels";
import RecordPaymentModal from "./components/RecordPaymentModal";
import StatusControl from "./components/StatusControl";
import SaleInvoiceCard from "@/features/invoices/components/SaleInvoiceCard";
import type { SaleDetail } from "./types";

const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const CARD = "rounded-xl border border-[#E5E7EA] bg-white p-4 sm:p-5";
const SECTION_TITLE = "text-sm font-semibold text-[#1A1C21]";
const MUTED = "text-xs text-[#5B5F6B]";

type LoadError = { title: string; message: string };

function describeLoadError(err: unknown): LoadError {
  if (err instanceof ApiError && err.status === 404) {
    return { title: "Sale not found", message: "This sale does not exist, or you do not have access to it." };
  }
  if (err instanceof ApiError && err.status === 403) {
    return { title: "Not allowed", message: "You do not have permission to view this sale." };
  }
  return {
    title: "Could not load the sale",
    message: err instanceof ApiError ? err.message : "Please try again in a moment.",
  };
}

export default function SaleDetailView({ saleIdParam }: { saleIdParam: string }) {
  const { token } = useAuth();
  const saleId = Number(saleIdParam);
  const idIsValid = Number.isInteger(saleId) && saleId > 0;

  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [loadError, setLoadError] = useState<LoadError | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !idIsValid) return;
    let cancelled = false;
    getSale(token, saleId)
      .then((data) => {
        if (cancelled) return;
        setSale(data);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSale(null);
        setLoadError(describeLoadError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, saleId, idIsValid]);

  function applyUpdate(updated: SaleDetail, message: string) {
    setSale(updated);
    setNotice(message);
  }

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={`${PAGE_TOP_BAR_TITLE} gap-3`}>
          <Link href="/dashboard/sales" className="text-sm font-medium text-[#0E4D3A] hover:underline">← Sales</Link>
          <h1 className="text-[20px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[24px]">{sale?.sale_no ?? "Sale"}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        {!idIsValid && <ErrorPanel title="Sale not found" message="This sale does not exist, or you do not have access to it." />}

        {idIsValid && loading && !sale && (
          <div role="status" aria-label="Loading sale" className="space-y-4" aria-busy="true">
            <div className="h-24 animate-pulse rounded-xl bg-[#EEF2F0]" />
            <div className="h-48 animate-pulse rounded-xl bg-[#EEF2F0]" />
          </div>
        )}

        {idIsValid && loadError && <ErrorPanel title={loadError.title} message={loadError.message} />}

        {sale && (
          <>
            {notice && (
              <div role="status" className="flex items-center justify-between rounded-lg border border-[#B7E0C9] bg-[#E6F4EC] px-4 py-3 text-sm text-[#0E4D3A]">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-4">
                <section className={CARD} aria-labelledby="sale-items">
                  <h2 id="sale-items" className={SECTION_TITLE}>Items</h2>
                  {!sale.actions.can_edit_items && (
                    <p className={`${MUTED} mt-1`}>This sale is {sale.order_status}, so its items are locked.</p>
                  )}
                  <ul className="mt-3 divide-y divide-[#F0F1F3] md:hidden" aria-label="Sale items">
                    {sale.items.map((item) => (
                      <li key={item.id} className="py-2.5 text-sm">
                        <p className="font-medium text-[#1A1C21]">{item.product_name}</p>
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
                    <table className="w-full min-w-[520px] text-left text-sm" aria-label="Sale items">
                      <thead>
                        <tr className="border-b border-[#E5E7EA] text-xs text-[#5B5F6B]">
                          <th className="py-2 pr-3 font-medium">Item</th>
                          <th className="py-2 pr-3 text-right font-medium">Qty</th>
                          <th className="py-2 pr-3 text-right font-medium">Unit price</th>
                          <th className="py-2 pr-3 text-right font-medium">Discount</th>
                          <th className="py-2 text-right font-medium">Line total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sale.items.map((item) => (
                          <tr key={item.id} className="border-b border-[#F0F1F3] text-[#1A1C21]">
                            <td className="py-2 pr-3">{item.product_name}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{item.quantity}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.unit_price)}</td>
                            <td className="py-2 pr-3 text-right tabular-nums">{formatRupees(item.discount)}</td>
                            <td className="py-2 text-right tabular-nums">{formatRupees(item.line_total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className={CARD} aria-labelledby="sale-payments">
                  <div className="flex items-center justify-between gap-3">
                    <h2 id="sale-payments" className={SECTION_TITLE}>Payments</h2>
                    {sale.actions.can_record_payment && (
                      <button type="button" onClick={() => setPaymentOpen(true)} className={PRIMARY}>Record payment</button>
                    )}
                  </div>
                  {sale.payments.length === 0 ? (
                    <p className={`${MUTED} mt-3`}>No payments yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[#F0F1F3]">
                      {sale.payments.map((payment) => (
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

                <section className={CARD} aria-labelledby="sale-history">
                  <h2 id="sale-history" className={SECTION_TITLE}>Activity</h2>
                  {sale.history.length === 0 ? (
                    <p className={`${MUTED} mt-3`}>No activity recorded.</p>
                  ) : (
                    <ol className="mt-3 space-y-2.5">
                      {sale.history.map((row) => (
                        <li key={`${row.entity_type}-${row.id}`} className="text-sm">
                          <span className="text-[#1A1C21]">{historyLine(row)}</span>
                          <span className={`${MUTED} block`}>
                            {formatDateTimeIst(row.created_at)}
                            {row.actor?.name ? ` · ${row.actor.name}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </div>

              <aside className="min-w-0 space-y-4">
                <section className={CARD} aria-labelledby="sale-summary">
                  <h2 id="sale-summary" className="sr-only">Sale summary</h2>
                  <div className="flex flex-wrap gap-2">
                    <SaleSourceBadge source={sale.source} />
                    <OrderStatusBadge status={sale.order_status} />
                    <PaymentStatusBadge status={sale.payment_status} />
                  </div>
                  <dl className="mt-4 space-y-2.5 text-sm">
                    <Row label="Date">{formatDateTimeIst(sale.sold_at)}</Row>
                    <Row label="Customer">
                      <span className="font-medium text-[#1A1C21]">{sale.customer.name ?? "—"}</span>
                      <span className={`${MUTED} block`}>{sale.customer.phone}</span>
                    </Row>
                    <Row label="Branch">{sale.branch.name ?? "—"}</Row>
                    <Row label="Created by">{sale.created_by?.name ?? "—"}</Row>
                    {sale.cancel_reason && <Row label="Cancel reason">{sale.cancel_reason}</Row>}
                    {sale.notes && <Row label="Notes">{sale.notes}</Row>}
                  </dl>
                </section>

                <section className={CARD} aria-labelledby="sale-totals">
                  <h2 id="sale-totals" className={SECTION_TITLE}>Totals</h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <Row label="Subtotal">{formatRupees(sale.subtotal)}</Row>
                    <Row label="Discount">{formatRupees(sale.discount_total)}</Row>
                    <Row label="Total"><span className="font-semibold">{formatRupees(sale.total_amount)}</span></Row>
                    <Row label="Paid">{formatRupees(sale.paid_amount)}</Row>
                  </dl>
                  <div className={`mt-4 rounded-lg px-4 py-3 ${Number(sale.balance_due) > 0 ? "bg-[#FDECEC]" : "bg-[#E6F4EC]"}`}>
                    <p className={MUTED}>{Number(sale.balance_due) > 0 ? "Balance due" : "Settled"}</p>
                    <p className={`text-2xl font-bold tabular-nums ${Number(sale.balance_due) > 0 ? "text-[#B42323]" : "text-[#0E4D3A]"}`}>
                      {Number(sale.balance_due) > 0 ? formatRupees(sale.balance_due) : "Paid in full"}
                    </p>
                  </div>
                </section>

                {token && <SaleInvoiceCard token={token} saleId={sale.id} orderStatus={sale.order_status} />}

                <section className={CARD} aria-labelledby="sale-status">
                  <h2 id="sale-status" className={SECTION_TITLE}>Order status</h2>
                  <div className="mt-3">
                    <StatusControl
                      token={token ?? ""}
                      sale={sale}
                      onUpdated={(updated) => applyUpdate(updated, `Order status is now ${updated.order_status}.`)}
                    />
                  </div>
                </section>
              </aside>
            </div>

            {paymentOpen && token && (
              <RecordPaymentModal
                token={token}
                sale={sale}
                onClose={() => setPaymentOpen(false)}
                onSaved={(updated) =>
                  applyUpdate(updated, `Payment recorded. Balance due is now ${formatRupees(updated.balance_due)}.`)
                }
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-xs text-[#5B5F6B]">{label}</dt>
      <dd className="min-w-0 text-right text-[#1A1C21]">{children}</dd>
    </div>
  );
}

function ErrorPanel({ title, message }: { title: string; message: string }) {
  return (
    <div role="alert" className={CARD}>
      <h2 className={SECTION_TITLE}>{title}</h2>
      <p className={`${MUTED} mt-1`}>{message}</p>
      <Link href="/dashboard/sales" className="mt-3 inline-block text-sm font-semibold text-[#0E4D3A] hover:underline">Back to sales</Link>
    </div>
  );
}
