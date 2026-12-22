"use client";

/**
 * QuotationDetail — one quote, laid out around what the person came to do.
 *
 *   Header   dark Ogera band: who the quote is for, its total, and where it is in the
 *            Draft → Sent → Accepted → Sale track. File actions (PDF, Edit) sit here.
 *   Next     the one step that moves this quote on, with its consequence spelled out
 *            (send it, record the answer, convert it, open the sale).
 *   Items    the products laid out like the printed quote; totals line up under Amount.
 *   Side     customer and a dated history of the quote.
 *
 * Phones read top to bottom: header, next step, items, notes, customer, history.
 *
 * Actions per status (unchanged rules):
 *   draft:    Edit, Mark as sent, Delete draft
 *   sent:     PDF, Mark accepted, Mark rejected (asks for a reason)
 *   accepted: PDF, Convert to sale (or Open sale once converted)
 *   rejected, expired: read-only
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { formatDate } from "@/lib/shared/format";
import { Button, Modal, Textarea, UiIcon, buttonClass, cn, toast, todayIst, type UiIconName } from "@/components/ui";
import SelectField from "@/components/SelectField";
import { useEnumOptions } from "@/hooks/useEnumOptions";
import { QuoteItemsTable, quoteMoney } from "./QuoteItemsTable";
import { QuotePDFDownload } from "./QuotePDFDownload";
import { useQuoteActions } from "../hooks/useQuoteActions";
import type { QuotationResponse, QuoteStatus } from "../types";

type Props = {
  quote: QuotationResponse;
  onReload: () => void;
  /** Base path like /dashboard/contacts/42/quotations */
  basePath: string;
};

const CARD = "rounded-card border border-navy-200/70 bg-white shadow-card";
const ON_DARK_BUTTON =
  "border-white/20 bg-white/10 text-white hover:bg-white/20 focus-visible:ring-white/40 focus-visible:ring-offset-0 disabled:text-white/50";

/** Whole days from today (IST) to a YYYY-MM-DD date; negative when it has passed. */
function daysUntil(date: string): number {
  const toUtc = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  return Math.round((toUtc(date.slice(0, 10)) - toUtc(todayIst())) / 86_400_000);
}

function validityText(quote: QuotationResponse): string | null {
  if (!quote.valid_until) return null;
  if (quote.status !== "draft" && quote.status !== "sent" && quote.status !== "expired") return `Valid until ${formatDate(quote.valid_until)}`;
  const days = daysUntil(quote.valid_until);
  if (days < 0) return `Expired ${formatDate(quote.valid_until)}`;
  if (days === 0) return "Valid until today";
  return `Valid for ${days} more ${days === 1 ? "day" : "days"}`;
}

// ── Stage track ──────────────────────────────────────────────────────────────

type Stage = { label: string; state: "done" | "current" | "todo" | "lost" };

function stagesFor(quote: QuotationResponse): Stage[] {
  const s = quote.status;
  const third: Stage =
    s === "rejected" ? { label: "Rejected", state: "lost" }
      : s === "expired" ? { label: "Expired", state: "lost" }
        : { label: "Accepted", state: s === "accepted" ? (quote.sale_id ? "done" : "current") : "todo" };
  return [
    { label: "Draft", state: s === "draft" ? "current" : "done" },
    { label: "Sent", state: s === "draft" ? "todo" : s === "sent" ? "current" : "done" },
    third,
    { label: "Sale", state: quote.sale_id ? "current" : "todo" },
  ];
}

function StageTrack({ quote }: { quote: QuotationResponse }) {
  const stages = stagesFor(quote);
  return (
    <ol aria-label="Quote progress" className="flex items-center gap-1.5 sm:gap-2">
      {stages.map((stage, i) => (
        <li key={stage.label} className="flex min-w-0 items-center gap-1.5 sm:gap-2" aria-current={stage.state === "current" ? "step" : undefined}>
          {i > 0 && <span aria-hidden="true" className={cn("h-px w-3 shrink-0 sm:w-6", stage.state === "todo" ? "bg-white/20" : "bg-brand-300/70")} />}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium",
              stage.state === "current" && "bg-brand-300 text-navy-900",
              stage.state === "done" && "bg-white/10 text-brand-300",
              stage.state === "todo" && "text-white/45",
              stage.state === "lost" && "bg-danger-600/90 text-white",
            )}
          >
            {stage.state === "done" && <UiIcon name="check" className="size-3.5" />}
            {stage.state === "lost" && <UiIcon name="close" className="size-3.5" />}
            {stage.label}
            <span className="sr-only">{stage.state === "done" ? " (done)" : stage.state === "current" ? " (now)" : stage.state === "lost" ? " (closed)" : ""}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

// ── Side panels ──────────────────────────────────────────────────────────────

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn(CARD, "p-5", className)}>
      <h2 className="text-sm font-semibold text-navy-900">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

type Event = { icon: UiIconName; label: string; date: string; detail?: ReactNode; tone?: "danger" | "brand" };

function History({ quote }: { quote: QuotationResponse }) {
  const events: Event[] = [{ icon: "pencil", label: "Created", date: quote.created_at, detail: quote.created_by_name ? `by ${quote.created_by_name}` : undefined }];
  if (quote.sent_at) events.push({ icon: "send", label: "Sent to customer", date: quote.sent_at });
  if (quote.accepted_at) events.push({ icon: "check", label: "Accepted", date: quote.accepted_at, tone: "brand" });
  if (quote.rejected_at) events.push({ icon: "close", label: "Rejected", date: quote.rejected_at, tone: "danger" });
  return (
    <ol className="relative space-y-4">
      {events.map((event, i) => (
        <li key={event.label} className="relative flex gap-3">
          {i < events.length - 1 && <span aria-hidden="true" className="absolute left-[13px] top-7 h-[calc(100%-4px)] w-px bg-navy-100" />}
          <span
            aria-hidden="true"
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full",
              event.tone === "brand" ? "bg-brand-50 text-brand-700" : event.tone === "danger" ? "bg-danger-50 text-danger-600" : "bg-navy-50 text-navy-500",
            )}
          >
            <UiIcon name={event.icon} className="size-3.5" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-medium text-navy-900">{event.label}</p>
            <p className="text-xs text-navy-500">{formatDate(event.date)}{event.detail ? <> · {event.detail}</> : null}</p>
          </div>
        </li>
      ))}
      {quote.valid_until && (
        <li className="relative flex gap-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-navy-200 text-navy-400">
            <UiIcon name="clock" className="size-3.5" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-sm font-medium text-navy-900">{quote.status === "expired" ? "Expired" : "Valid until"}</p>
            <p className="text-xs text-navy-500">{formatDate(quote.valid_until)}</p>
          </div>
        </li>
      )}
    </ol>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export function QuotationDetail({ quote, onReload, basePath }: Props) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectCode, setRejectCode] = useState("");
  // The same "loss reasons" list the deals board uses (Settings → Lists & Options). With none set up, a note alone is enough.
  const { options: lossReasons } = useEnumOptions("loss_reason");
  const reasonLabel = lossReasons.find((r) => r.value === rejectCode)?.label ?? "";
  const rejectText = [reasonLabel, rejectReason.trim()].filter(Boolean).join(" — ");
  const canReject = lossReasons.length > 0 ? Boolean(rejectCode) : Boolean(rejectReason.trim());
  function closeReject() { setRejectOpen(false); setRejectReason(""); setRejectCode(""); }
  const { send, accept, reject, convert, softDelete, loading, error } = useQuoteActions(() => onReload());

  async function handleSend() {
    if (await send(quote.id)) toast.success(`${quote.quote_no} marked as sent.`);
  }

  async function handleAccept() {
    const result = await accept(quote.id);
    if (!result) return;
    // With auto-convert on, accepting already made the sale; otherwise it waits under "Ready to convert".
    toast.success(result.sale_id ? "Quote accepted. The contact moved to Won and the sale was created." : "Quote accepted. The contact moved to Won.");
  }

  async function handleReject() {
    if (!canReject) return;
    if (await reject(quote.id, rejectText.slice(0, 500))) {
      closeReject();
      toast.success("Quote rejected. The contact went back to Negotiation.");
    }
  }

  async function handleConvert() {
    const result = await convert(quote.id);
    if (!result) return;
    toast.success(result.sale_no ? `Sale ${result.sale_no} created from ${quote.quote_no}.` : `Sale created from ${quote.quote_no}.`);
    // Open the new sale; without its id, reload so the quote shows its "Open sale" link.
    if (result.sale_id) router.push(`/dashboard/sales/${result.sale_id}`);
    else onReload();
  }

  async function confirmDelete() {
    const ok = await softDelete(quote.id);
    setDeleteOpen(false);
    if (ok) {
      toast.success(`Draft ${quote.quote_no} deleted.`);
      router.push(basePath);
    }
  }

  const status: QuoteStatus = quote.status;
  const itemCount = quote.items.length;
  const discount = Number(quote.discount_total) || 0;
  const validity = validityText(quote);
  const canDownload = status === "sent" || status === "accepted";

  return (
    <div className="space-y-4 sm:space-y-5">
      {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">{error}</p>}

      {/* Header band */}
      <section aria-label="Quote summary" className="relative isolate overflow-clip rounded-card bg-[linear-gradient(140deg,#0a1b2e_0%,#112a46_60%,#0b4a37_140%)] p-4 text-white shadow-lg sm:p-6">
        <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-3">
            <p className="text-sm text-white/65">
              Quote <span className="font-medium tabular-nums text-white/90">{quote.quote_no}</span> for
            </p>
            <h2 className="break-words text-2xl font-semibold tracking-[-0.015em] sm:text-[28px]">
              <Link href={`/dashboard/contacts/${quote.contact_id}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50">
                {quote.contact_name || "Unnamed contact"}
              </Link>
            </h2>
            <StageTrack quote={quote} />
          </div>

          <div className="flex flex-col gap-4 lg:items-end">
            <div className="lg:text-right">
              <p className="text-sm text-white/65">Total</p>
              <p className="text-[28px] font-semibold tabular-nums tracking-[-0.02em] sm:text-4xl">{quoteMoney(quote.total_amount)}</p>
              <p className="mt-1 text-xs text-white/60">
                {itemCount} {itemCount === 1 ? "product" : "products"}
                {discount > 0 && <>, {quoteMoney(discount)} off</>}
                {validity && <>. {validity}</>}
              </p>
            </div>
            {(canDownload || status === "draft") && (
              <div className="flex flex-wrap gap-2 lg:justify-end">
                {status === "draft" && (
                  <Link href={`${basePath}/${quote.id}/edit`} className={buttonClass("secondary", "md", ON_DARK_BUTTON)}>
                    <UiIcon name="pencil" /> Edit
                  </Link>
                )}
                {canDownload && <QuotePDFDownload quoteId={quote.id} quoteNo={quote.quote_no} className={cn("shadow-none", ON_DARK_BUTTON)} />}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_auto_1fr]">
        {/* Next step: first on phones, top of the side column on desktop */}
        <NextStep
          quote={quote}
          loading={loading}
          onSend={handleSend}
          onAccept={handleAccept}
          onReject={() => setRejectOpen(true)}
          onConvert={handleConvert}
          onDelete={() => setDeleteOpen(true)}
          className="lg:col-start-2 lg:row-start-1"
        />

        {/* The document */}
        <section aria-labelledby="quote-items-title" className={cn(CARD, "min-w-0 overflow-hidden lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:self-start")}>
          <div className="flex items-baseline justify-between gap-3 px-4 pb-3 pt-4 sm:px-5">
            <h2 id="quote-items-title" className="text-sm font-semibold text-navy-900">Products</h2>
            <p className="text-xs text-navy-500">Prices in Indian rupees</p>
          </div>
          <QuoteItemsTable quote={quote} />
          {quote.gst && (
            <dl aria-label="GST included in this quote" className="flex flex-wrap items-baseline gap-x-5 gap-y-1 border-t border-navy-100 bg-navy-50/60 px-4 py-3 text-xs text-navy-600 sm:justify-end sm:px-5">
              <dt className="w-full font-medium text-navy-800 sm:mr-auto sm:w-auto">Prices include GST</dt>
              {([["Taxable value", quote.gst.taxable_total], ["CGST", quote.gst.cgst_total], ["SGST", quote.gst.sgst_total]] as const).map(([label, value]) => (
                <div key={label} className="flex gap-1.5">
                  <dt>{label}</dt>
                  <dd className="font-medium tabular-nums text-navy-900">₹{Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd>
                </div>
              ))}
            </dl>
          )}
          {quote.notes && (
            <div className="border-t border-navy-100 px-4 py-4 sm:px-5">
              <h3 className="text-xs font-medium text-navy-500">Notes for the customer</h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-navy-800">{quote.notes}</p>
            </div>
          )}
        </section>

        <Panel title="Customer" className="lg:col-start-2">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <UiIcon name="user" className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-navy-900">{quote.contact_name || "Unnamed contact"}</p>
              <Link href={`/dashboard/contacts/${quote.contact_id}`} className="text-xs font-medium text-brand-700 hover:underline">Open contact</Link>
            </div>
          </div>
        </Panel>

        <Panel title="History" className="lg:col-start-2 lg:self-start">
          <History quote={quote} />
        </Panel>
      </div>

      <Modal open={rejectOpen} onClose={closeReject} busy={loading} size="sm" title="Reject quote" description="Say why the customer is rejecting it, so the reason is on record."
        footer={<><Button disabled={loading} onClick={closeReject}>Cancel</Button><Button variant="destructive" loading={loading} disabled={!canReject} onClick={handleReject}>Reject quote</Button></>}>
        <div className="space-y-4">
          {lossReasons.length > 0 && <SelectField label="Reason" value={rejectCode} onChange={setRejectCode} placeholder="Select a reason" options={lossReasons.map((r) => ({ value: r.value, label: r.label }))} />}
          <Textarea aria-label={lossReasons.length > 0 ? "Note (optional)" : "Reject reason"} data-autofocus={lossReasons.length === 0 || undefined} rows={lossReasons.length > 0 ? 3 : 4} maxLength={400} placeholder={lossReasons.length > 0 ? "Add a note (optional)" : "Why is the customer rejecting this quote?"} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} busy={loading} size="sm" placement="center" title="Delete this draft quote?" description="This cannot be undone."
        footer={<><Button disabled={loading} onClick={() => setDeleteOpen(false)}>Cancel</Button><Button variant="destructive" loading={loading} onClick={() => void confirmDelete()}>Delete draft</Button></>}>
        <span className="sr-only">Choose Delete draft to remove the quote.</span>
      </Modal>
    </div>
  );
}

// ── Next step ────────────────────────────────────────────────────────────────

function NextStep({ quote, loading, onSend, onAccept, onReject, onConvert, onDelete, className }: {
  quote: QuotationResponse;
  loading: boolean;
  onSend: () => void;
  onAccept: () => void;
  onReject: () => void;
  onConvert: () => void;
  onDelete: () => void;
  className?: string;
}) {
  const total = quoteMoney(quote.total_amount);
  let title: string;
  let body: ReactNode;
  let actions: ReactNode = null;
  let tone: "brand" | "danger" | "muted" = "brand";

  switch (quote.status) {
    case "draft":
      title = "Send it to the customer";
      body = "Mark the quote as sent once the customer has it. You can still edit it until then.";
      actions = (
        <>
          <Button variant="primary" className="w-full" loading={loading} leadingIcon={<UiIcon name="send" />} onClick={onSend}>Mark as sent</Button>
          <Button variant="ghost" className="w-full text-danger-600 hover:bg-danger-50 hover:text-danger-700" disabled={loading} leadingIcon={<UiIcon name="trash" />} onClick={onDelete}>Delete draft</Button>
        </>
      );
      break;
    case "sent":
      title = "Record the customer's answer";
      body = <>Accepting moves the contact to Won and lets you turn this into a sale for {total}.</>;
      actions = (
        <>
          <Button variant="primary" className="w-full" loading={loading} leadingIcon={<UiIcon name="check" />} onClick={onAccept}>Mark accepted</Button>
          <Button variant="danger" className="w-full" disabled={loading} onClick={onReject}>Mark rejected</Button>
        </>
      );
      break;
    case "accepted":
      if (quote.sale_id) {
        title = "Sale created";
        body = "This quote is now a sale. Record payments and delivery there.";
        actions = (
          <Link href={`/dashboard/sales/${quote.sale_id}`} className={buttonClass("primary", "md", "w-full")}>
            <UiIcon name="bag" /> Open sale <UiIcon name="arrow" />
          </Link>
        );
      } else {
        title = "Turn it into a sale";
        body = <>Creates a sale with {quote.items.length === 1 ? "this product" : `these ${quote.items.length} products`} for {total}. The quote stays as it is.</>;
        actions = <Button variant="primary" className="w-full" loading={loading} leadingIcon={<UiIcon name="bag" />} onClick={onConvert}>Convert to sale</Button>;
      }
      break;
    case "rejected":
      tone = "danger";
      title = "The customer said no";
      body = quote.reject_reason ? <>Reason: <span className="text-navy-900">{quote.reject_reason}</span></> : "No reason was recorded.";
      break;
    default:
      tone = "muted";
      title = "This quote has expired";
      body = quote.valid_until ? `It was valid until ${formatDate(quote.valid_until)}. Make a new quote to offer it again.` : "Make a new quote to offer it again.";
  }

  return (
    <section
      aria-label={tone === "brand" ? "Next step" : "Outcome"}
      className={cn(
        CARD,
        "relative overflow-hidden p-5",
        tone === "brand" && "border-brand-600/30",
        tone === "danger" && "border-danger-200",
        className,
      )}
    >
      <span aria-hidden="true" className={cn("absolute inset-x-0 top-0 h-1", tone === "brand" ? "bg-brand-gradient" : tone === "danger" ? "bg-danger-600" : "bg-navy-200")} />
      <p className={cn("text-xs font-medium", tone === "brand" ? "text-brand-700" : tone === "danger" ? "text-danger-600" : "text-navy-500")}>{tone === "brand" ? "Next step" : "Outcome"}</p>
      <h2 className="mt-1 text-base font-semibold text-navy-900">{title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{body}</p>
      {actions && <div className="mt-4 flex flex-col gap-2">{actions}</div>}
    </section>
  );
}
