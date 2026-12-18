"use client";

/**
 * /dashboard/sales/[id]: one sale, laid out around the two jobs left on it: collect the money and deliver.
 *
 *   Header   dark Ogera band: customer, total, how much is paid (bar), and the order track
 *            Placed → Confirmed → Delivered (Cancelled shows red).
 *   Next     collect the balance (Record payment) and move the order on (StatusControl, Cancel).
 *   Items    the shared document table; Paid and Balance due line up under Amount.
 *   Then     payments, details (branch, seller, notes) and activity from record_logs.
 *
 * The server decides what the user may do (SaleDetail.actions) and checks every change. A sale outside
 * the user's scope comes back as 404, shown as "not found" so its existence is not revealed.
 */

import { Ban, CalendarDays, Check, CircleCheck, MapPin, NotebookText, Phone, Tag, UserRound, Wallet } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { formatRupees } from "@/lib/shared/format";
import { Button, LineItemsTable, cn, documentMoney, toast, type LineItemsExtraRow } from "@/components/ui";
import { getSale } from "./api/sales";
import { formatDateTimeIst, historyLine } from "./detail";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, SALE_SOURCE_LABEL } from "./components/SaleBadges";
import { PAYMENT_METHOD_LABEL } from "./components/paymentLabels";
import RecordPaymentModal from "./components/RecordPaymentModal";
import SaleBillDownload from "./components/SaleBillDownload";
import SaleInvoiceCard from "@/features/invoices/components/SaleInvoiceCard";
import StatusControl from "./components/StatusControl";
import type { SaleDetail } from "./types";

const CARD = "rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5";
const PANEL = "rounded-card border border-navy-200/70 bg-white shadow-card";
const SECTION_TITLE = "text-sm font-medium text-navy-900";
const MUTED = "text-xs text-navy-500";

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
    toast.success(message);
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={`${PAGE_TOP_BAR_TITLE} min-w-0 gap-3`}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{sale?.sale_no ?? "Sale"}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <BackLink sticky href="/dashboard/sales" label="Back to sales" />

      <main className="min-w-0 flex-1 space-y-4 px-4 py-4 sm:px-7 sm:py-5">
        {!idIsValid && <ErrorPanel title="Sale not found" message="This sale does not exist, or you do not have access to it." />}

        {idIsValid && loading && !sale && (
          <div role="status" aria-label="Loading sale" className="space-y-4" aria-busy="true">
            <div className="h-24 animate-pulse rounded-card bg-navy-100" />
            <div className="h-48 animate-pulse rounded-card bg-navy-100" />
          </div>
        )}

        {idIsValid && loadError && <ErrorPanel title={loadError.title} message={loadError.message} />}

        {sale && <SaleBody sale={sale} token={token} onUpdated={applyUpdate} onRecordPayment={() => setPaymentOpen(true)} />}

        {sale && paymentOpen && token && (
          <RecordPaymentModal
            token={token}
            sale={sale}
            onClose={() => setPaymentOpen(false)}
            onSaved={(updated) => applyUpdate(updated, `Payment recorded. Balance due is now ${formatRupees(updated.balance_due)}.`)}
          />
        )}
      </main>
    </div>
  );
}

function ErrorPanel({ title, message }: { title: string; message: string }) {
  return (
    <div role="alert" className={CARD}>
      <h2 className={SECTION_TITLE}>{title}</h2>
      <p className={`${MUTED} mt-1`}>{message}</p>
      <Link href="/dashboard/sales" className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">Back to sales</Link>
    </div>
  );
}

// ── Body ────────────────────────────────────────────────────────────────────

function SaleBody({ sale, token, onUpdated, onRecordPayment }: { sale: SaleDetail; token: string | null; onUpdated: (updated: SaleDetail, message: string) => void; onRecordPayment: () => void }) {
  const total = Number(sale.total_amount) || 0;
  const paid = Number(sale.paid_amount) || 0;
  const balance = Number(sale.balance_due) || 0;
  const paidShare = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  const cancelled = sale.order_status === "cancelled";

  const extraRows: LineItemsExtraRow[] = [
    { label: "Paid", value: paid > 0 ? `−${documentMoney(paid)}` : documentMoney(0), tone: "brand" },
    { label: balance > 0 ? "Balance due" : "Balance", value: balance > 0 ? documentMoney(balance) : "Paid in full", tone: balance > 0 ? "danger" : "brand", strong: true },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header band */}
      <section aria-label="Sale summary" className="relative isolate overflow-clip rounded-card bg-[linear-gradient(140deg,#0a1b2e_0%,#112a46_60%,#0b4a37_140%)] p-4 text-white shadow-lg sm:p-6">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-2 sm:space-y-3">
            <p className="text-sm text-white/65">
              Sale on {formatDateTimeIst(sale.sold_at)} for
            </p>
            <h2 className="break-words text-xl font-semibold tracking-[-0.015em] sm:text-[28px]">
              <Link href={`/dashboard/contacts/${sale.customer.id}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                {sale.customer.name ?? "Unnamed customer"}
              </Link>
            </h2>
            <OrderTrack status={sale.order_status} />
          </div>

          <div className="w-full space-y-2 lg:w-72">
            <div className="lg:text-right">
              <p className="text-sm text-white/65">Total</p>
              <p className="text-[28px] font-semibold tabular-nums tracking-[-0.02em] sm:text-4xl">{documentMoney(total)}</p>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Share of the total paid" aria-valuenow={paidShare} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-brand-300" style={{ width: `${paidShare}%` }} />
            </div>
            <p className="flex justify-between gap-3 text-xs text-white/70">
              <span>Paid {documentMoney(paid)} ({PAYMENT_STATUS_LABEL[sale.payment_status].toLowerCase()})</span>
              <span className={balance > 0 ? "font-medium text-[#ffc9c3]" : "text-brand-300"}>{balance > 0 ? `${documentMoney(balance)} due` : "Settled"}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <section aria-labelledby="sale-items" className={cn(PANEL, "overflow-hidden")}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 pb-3 pt-4 sm:px-5">
              <h2 id="sale-items" className="text-sm font-semibold text-navy-900">Products</h2>
              <p className="text-xs text-navy-500">{sale.actions.can_edit_items ? "Prices in Indian rupees" : `Locked: this sale is ${ORDER_STATUS_LABEL[sale.order_status].toLowerCase()}`}</p>
            </div>
            <LineItemsTable items={sale.items} discountTotal={sale.discount_total} total={sale.total_amount} extraRows={cancelled ? [] : extraRows} caption="Products on this sale" />
          </section>

          <section aria-labelledby="sale-payments" className={PANEL}>
            <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-5">
              <h2 id="sale-payments" className="text-sm font-semibold text-navy-900">Payments</h2>
              <span className="text-xs text-navy-500">{sale.payments.length} {sale.payments.length === 1 ? "payment" : "payments"}</span>
            </div>
            {sale.payments.length === 0 ? (
              <p className="px-4 pb-5 pt-3 text-sm text-navy-500 sm:px-5">No payments yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-navy-100">
                {sale.payments.map((payment) => (
                  <li key={payment.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Wallet className="size-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-navy-900">
                        {PAYMENT_METHOD_LABEL[payment.method]}
                        {payment.method === "other" && payment.other_note ? ` (${payment.other_note})` : ""}
                        {payment.reference && <span className="font-normal text-navy-500"> · {payment.reference}</span>}
                      </p>
                      <p className="text-xs text-navy-500">{formatDateTimeIst(payment.paid_at)}{payment.recorded_by?.name ? ` · by ${payment.recorded_by.name}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-navy-900">{documentMoney(payment.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="sale-history" className={CARD}>
            <h2 id="sale-history" className="text-sm font-semibold text-navy-900">Activity</h2>
            {sale.history.length === 0 ? (
              <p className={`${MUTED} mt-3`}>No activity recorded.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {sale.history.map((row, i) => (
                  <li key={`${row.entity_type}-${row.id}`} className="relative flex gap-3">
                    {i < sale.history.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 h-full w-px bg-navy-100" />}
                    <span aria-hidden="true" className="mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-brand-600 bg-white" />
                    <div className="min-w-0">
                      <p className="text-sm text-navy-900">{historyLine(row)}</p>
                      <p className={MUTED}>{formatDateTimeIst(row.created_at)}{row.actor?.name ? ` · ${row.actor.name}` : ""}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="contents">
          {/* Phones: the next step first, then the products, with the details last. Wide screens stack both in the right column. */}
          <div className="min-w-0 max-lg:-order-1 lg:col-start-2 lg:row-start-1">
            <NextStep sale={sale} token={token} balance={balance} onUpdated={onUpdated} onRecordPayment={onRecordPayment} />
          </div>

          <section aria-labelledby="sale-details" className={cn(CARD, "min-w-0 lg:col-start-2 lg:row-start-2")}>
            <h2 id="sale-details" className="text-sm font-semibold text-navy-900">Details</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <Detail icon={<Phone className="size-4" />} label="Phone">
                {sale.customer.phone ? <a href={`tel:${sale.customer.phone}`} className="text-brand-700 hover:underline">{sale.customer.phone}</a> : "—"}
              </Detail>
              <Detail icon={<Tag className="size-4" />} label="Source">{SALE_SOURCE_LABEL[sale.source]}</Detail>
              <Detail icon={<MapPin className="size-4" />} label="Branch">{sale.branch.name ?? "—"}</Detail>
              <Detail icon={<UserRound className="size-4" />} label="Sold by">{sale.created_by?.name ?? "—"}</Detail>
              <Detail icon={<CalendarDays className="size-4" />} label="Date">{formatDateTimeIst(sale.sold_at)}</Detail>
              {sale.notes && <Detail icon={<NotebookText className="size-4" />} label="Notes"><span className="whitespace-pre-wrap break-words">{sale.notes}</span></Detail>}
            </dl>
            <div className="mt-4 border-t border-navy-100 pt-4">
              <SaleBillDownload saleId={sale.id} saleNo={sale.sale_no} />
            </div>
          </section>

          {token && (
            <div className="min-w-0 lg:col-start-2">
              <SaleInvoiceCard token={token} saleId={sale.id} orderStatus={sale.order_status} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

const ORDER_STEPS = ["placed", "confirmed", "delivered"] as const;

function OrderTrack({ status }: { status: SaleDetail["order_status"] }) {
  const reached = status === "cancelled" ? -1 : ORDER_STEPS.indexOf(status);
  return (
    <ol aria-label="Order progress" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {ORDER_STEPS.map((step, i) => {
        const state = i < reached ? "done" : i === reached ? "current" : "todo";
        return (
          <li key={step} className="flex items-center gap-1.5 sm:gap-2" aria-current={state === "current" ? "step" : undefined}>
            {i > 0 && <span aria-hidden="true" className={cn("h-px w-3 sm:w-6", state === "todo" ? "bg-white/20" : "bg-brand-300/70")} />}
            <span className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
              state === "current" && "bg-brand-300 text-navy-900",
              state === "done" && "bg-white/10 text-brand-300",
              state === "todo" && "text-white/45",
            )}>
              {state === "done" && <Check className="size-3.5" aria-hidden="true" />}
              {ORDER_STATUS_LABEL[step]}
            </span>
          </li>
        );
      })}
      {status === "cancelled" && (
        <li className="flex items-center gap-1.5 sm:gap-2">
          <span aria-hidden="true" className="h-px w-3 bg-white/20 sm:w-6" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-600/90 px-2.5 py-1 text-xs font-medium text-white"><Ban className="size-3.5" aria-hidden="true" />Cancelled</span>
        </li>
      )}
    </ol>
  );
}

function NextStep({ sale, token, balance, onUpdated, onRecordPayment }: { sale: SaleDetail; token: string | null; balance: number; onUpdated: (updated: SaleDetail, message: string) => void; onRecordPayment: () => void }) {
  if (sale.order_status === "cancelled") {
    return (
      <section aria-label="Outcome" className={cn(CARD, "relative overflow-hidden border-danger-200")}>
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-danger-600" />
        <p className="text-xs font-medium text-danger-600">Outcome</p>
        <h2 className="mt-1 text-base font-semibold text-navy-900">This sale was cancelled</h2>
        <p className="mt-1.5 text-sm text-navy-600">{sale.cancel_reason ? <>Reason: <span className="text-navy-900">{sale.cancel_reason}</span></> : "No reason was recorded."}</p>
      </section>
    );
  }
  const collect = balance > 0 && sale.actions.can_record_payment;
  const done = balance <= 0 && sale.order_status === "delivered";
  return (
    <section aria-label="Next step" className={cn(CARD, "relative overflow-hidden border-brand-600/30")}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
      <p className="text-xs font-medium text-brand-700">{done ? "All done" : "Next step"}</p>
      <h2 className="mt-1 text-base font-semibold text-navy-900">
        {collect ? `Collect ${documentMoney(balance)}` : done ? "Paid and delivered" : balance > 0 ? `${documentMoney(balance)} still due` : "Paid in full"}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-navy-600">
        {collect ? "Record each payment as it comes in. The balance updates straight away." : done ? "Nothing left to do on this sale." : "Move the order along as it is confirmed and delivered."}
      </p>
      {collect && (
        <Button variant="primary" className="mt-4 w-full" onClick={onRecordPayment} leadingIcon={<Wallet className="size-4" aria-hidden="true" />}>Record payment</Button>
      )}
      {!done && (
        <div className="mt-4 border-t border-navy-100 pt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-navy-500"><CircleCheck className="size-3.5" aria-hidden="true" />Order is {ORDER_STATUS_LABEL[sale.order_status].toLowerCase()}</p>
          <StatusControl token={token ?? ""} sale={sale} quiet={collect} onUpdated={(updated) => onUpdated(updated, `Order is now ${ORDER_STATUS_LABEL[updated.order_status].toLowerCase()}.`)} />
        </div>
      )}
    </section>
  );
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 text-navy-400">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-navy-500">{label}</dt>
        <dd className="text-navy-900">{children}</dd>
      </div>
    </div>
  );
}
