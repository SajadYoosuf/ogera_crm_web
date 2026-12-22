"use client";

/**
 * QuotationForm — build or edit a quote draft.
 *
 * Left: the customer and the lines. Right: the running total with the save button, then how long
 * the prices hold and the terms. On phones the total and save button stay in a bar at the bottom.
 * On create the contact's products are pre-loaded as lines.
 * Notes are labelled "Terms & Conditions" since the backend stores them in `notes`.
 */

import { useMarkFormSaved } from "@/components/FreshForm";
import { useEffect, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button, DateField, Skeleton, cn, toast } from "@/components/ui";
import { addDays, formatDateKey, todayIst } from "@/components/ui/Calendar";
import { RECORD_BAND } from "@/components/ui/Record";
import { useAuth } from "@/context/AuthContext";
import { apiCall } from "@/lib/api/auth";
import { createQuotation, updateQuotation } from "../api/quotations";
import { QuoteLineItems, lineProblem, money, quoteTotals, type LineItem } from "./QuoteLineItems";
import type { QuotationItemCreate, QuotationResponse } from "../types";

type ContactProduct = {
  product_id: number;
  product_name: string;
  quantity: string;
  unit_price_snapshot: string;
};

type Props = {
  contactId: number;
  leadId?: number | null;
  existing?: QuotationResponse;
  /** Who the quote is for, shown above the lines. */
  customer?: ReactNode;
  onSaved: (quote: QuotationResponse) => void;
  onCancel: () => void;
};

const CARD = "rounded-card border border-navy-200/70 bg-white shadow-card";
const TEXTAREA =
  "min-h-[104px] w-full resize-y rounded-control border border-navy-200 bg-white px-3 py-2.5 text-base text-navy-800 shadow-xs outline-none transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 sm:text-sm";
const VALID_DAYS = [7, 15, 30];

export function QuotationForm({ contactId, leadId, existing, customer, onSaved, onCancel }: Props) {
  const { token } = useAuth();
  const isEdit = !!existing;

  const [lines, setLineState] = useState<LineItem[]>(() =>
    (existing?.items ?? []).map((i) => ({
      _key: crypto.randomUUID(),
      product_id: i.product_id,
      product_name: i.product_name,
      quantity: String(Number(i.quantity)),
      unit_price: String(Number(i.unit_price)),
      discount: String(Number(i.discount)),
    })),
  );
  const [validUntil, setValidUntil] = useState(existing?.valid_until ?? "");
  const [terms, setTerms] = useState(existing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const markSaved = useMarkFormSaved();
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [prefillLoading, setPrefillLoading] = useState(!isEdit);

  const setLines: typeof setLineState = (next) => { setDirty(true); setLineState(next); };

  useEffect(() => {
    if (isEdit || !token) return;
    let cancelled = false;
    apiCall<ContactProduct[]>(token, "GET", `/contacts/${contactId}/products`)
      .then((rows) => {
        if (cancelled) return;
        setLineState(
          rows.map((p) => ({
            _key: crypto.randomUUID(),
            product_id: p.product_id,
            product_name: p.product_name,
            quantity: String(Number(p.quantity)),
            unit_price: String(Number(p.unit_price_snapshot)),
            discount: "0",
          })),
        );
      })
      .catch(() => {/* lines can still be added by hand */})
      .finally(() => { if (!cancelled) setPrefillLoading(false); });
    return () => { cancelled = true; };
  }, [token, contactId, isEdit]);

  // Warn before a reload or tab close throws away unsaved work.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const totals = quoteTotals(lines);
  const today = todayIst();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (lines.length === 0) { setError("Add at least one product to the quote."); return; }
    if (lines.some((l) => lineProblem(l))) { setError("Fix the marked lines, then save."); return; }
    if (!token) return;
    setError(null);
    setSaving(true);

    const items: QuotationItemCreate[] = lines.map((l) => ({
      product_id: l.product_id ?? undefined,
      product_name: l.product_name.trim(),
      quantity: l.quantity,
      unit_price: l.unit_price || "0",
      discount: l.discount || "0",
    }));
    const body = { items, notes: terms.trim() || null, valid_until: validUntil || null };

    try {
      const result = existing
        ? await updateQuotation(token, existing.id, body)
        : await createQuotation(token, { contact_id: contactId, lead_id: leadId ?? null, ...body });
      setDirty(false);
      markSaved();
      toast.success(existing ? "Quotation updated." : "Quotation created.");
      onSaved(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save the quote. Try again.");
    } finally {
      setSaving(false);
    }
  }

  // Enter in a field must not save a half-built quote. Ctrl or ⌘ + Enter saves.
  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey) { event.preventDefault(); event.currentTarget.requestSubmit(); }
    else if ((event.target as HTMLElement).tagName === "INPUT") event.preventDefault();
  }

  const saveLabel = saving ? "Saving…" : isEdit ? "Save changes" : "Save draft";
  const count = `${lines.length} ${lines.length === 1 ? "product" : "products"}`;
  const errorBox = error && (
    <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-600">{error}</p>
  );

  return (
    <form onSubmit={handleSubmit} onKeyDown={onKeyDown} onInput={() => setDirty(true)} noValidate>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          {customer}
          <section aria-labelledby="quote-lines" className={cn(CARD, "pt-4")}>
            <h2 id="quote-lines" className="mb-3 px-4 text-sm font-semibold text-navy-900 sm:px-5">Products</h2>
            {prefillLoading ? (
              <div className="px-5 pb-6" role="status" aria-label="Loading the contact’s products"><div className="space-y-2.5"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-2/3" /></div></div>
            ) : (
              <QuoteLineItems lines={lines} setLines={setLines} token={token} showProblems={tried} />
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[140px]">
          <section aria-label="Quote total" className={cn("relative isolate overflow-clip rounded-card p-5 text-white shadow-lg", RECORD_BAND)}>
            <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-brand-600/25 blur-3xl" />
            <p className="text-sm text-white/65">Total</p>
            <p className="mt-0.5 break-words text-4xl font-semibold tabular-nums tracking-[-0.02em]" aria-live="polite">{money(totals.total)}</p>
            <dl className="mt-4 space-y-1.5 border-t border-white/15 pt-3 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-white/65">Subtotal, {count}</dt><dd className="tabular-nums">{money(totals.subtotal)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-white/65">Discount</dt><dd className={cn("tabular-nums", totals.discount > 0 ? "text-brand-300" : "text-white/50")}>{totals.discount > 0 ? `−${money(totals.discount)}` : money(0)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-white/65">Prices hold until</dt><dd>{validUntil ? formatDateKey(validUntil) : "No end date"}</dd></div>
            </dl>
            <div className="mt-4 hidden space-y-2 lg:block">
              {errorBox}
              <Button type="submit" variant="primary" className="w-full" loading={saving} disabled={prefillLoading}>{saveLabel}</Button>
              <Button type="button" variant="ghost" className="w-full text-white/75 hover:bg-white/10 hover:text-white" onClick={onCancel} disabled={saving}>Cancel</Button>
            </div>
          </section>

          <section aria-label="Validity and terms" className={cn(CARD, "space-y-4 p-4 sm:p-5")}>
            <div>
              <DateField label="Valid until" placeholder="No end date" value={validUntil} min={today} onChange={(v) => { setDirty(true); setValidUntil(v); }} />
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick end dates">
                {VALID_DAYS.map((days) => {
                  const date = addDays(today, days);
                  const on = validUntil === date;
                  return (
                    <button key={days} type="button" aria-pressed={on} onClick={() => { setDirty(true); setValidUntil(on ? "" : date); }} className={cn("tap rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35", on ? "border-brand-600 bg-brand-600 text-white" : "border-navy-200 bg-white text-navy-700 hover:border-brand-600 hover:text-brand-700")}>
                      {days} days
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="quote-terms" className="mb-1.5 block text-sm font-medium text-navy-900">Terms & Conditions</label>
              <textarea id="quote-terms" className={TEXTAREA} maxLength={2000} placeholder="Payment, delivery, warranty…" value={terms} onChange={(e) => setTerms(e.target.value)} />
              <p className="mt-1 text-xs text-navy-500">Printed on the quote PDF.</p>
            </div>
          </section>
        </aside>
      </div>

      {/* Phones and small screens: total and save stay in reach. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-4 space-y-2 border-t border-navy-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-7 sm:px-7 lg:hidden">
        {errorBox}
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1">
            <span className="block text-xs text-navy-500">Total, {count}</span>
            <span className="block truncate text-xl font-semibold tabular-nums text-navy-900">{money(totals.total)}</span>
          </p>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="primary" loading={saving} disabled={prefillLoading}>{saveLabel}</Button>
        </div>
      </div>
    </form>
  );
}
