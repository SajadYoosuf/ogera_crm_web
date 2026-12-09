"use client";

/**
 * QuotationForm — create or edit a quote draft.
 *
 * On create: pre-loads the contact's products as line items.
 * On edit: starts from the quote's current items.
 * Notes field is labelled "Terms & Conditions" in the UI since
 * the backend stores it in `notes`.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiCall } from "@/lib/api/auth";
import { createQuotation, updateQuotation } from "../api/quotations";
import { QuoteLineItems, type LineItem } from "./QuoteLineItems";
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
  onSaved: (quote: QuotationResponse) => void;
  onCancel: () => void;
};

const SECTION = "rounded-card border border-navy-200/70 bg-white shadow-card p-5";
const SECTION_TITLE = "mb-4 text-sm font-medium text-navy-900";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-navy-700";
const FIELD =
  "min-h-11 w-full rounded-control border border-navy-200 bg-white px-3 text-sm text-navy-800 shadow-xs outline-none transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 disabled:bg-navy-50 disabled:text-navy-500 sm:min-h-9";
const TEXTAREA =
  "min-h-[88px] w-full resize-y rounded-control border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-800 shadow-xs outline-none transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 disabled:bg-navy-50";
const PRIMARY =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-brand-600/35 disabled:cursor-not-allowed sm:min-h-9 border-brand-800/70 bg-brand-gradient text-white shadow-brand hover:brightness-110 disabled:border-navy-100 disabled:bg-none disabled:bg-navy-100 disabled:text-navy-400 disabled:shadow-none";
const GHOST =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-medium px-4 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-brand-600/35 disabled:cursor-not-allowed sm:min-h-9 border-navy-200 bg-white text-navy-800 shadow-card hover:border-navy-300 hover:bg-navy-50 disabled:text-navy-400 disabled:shadow-none";

function toLineItems(items: QuotationItemCreate[]): LineItem[] {
  return items.map((i) => ({
    ...i,
    _key: crypto.randomUUID(),
    product_id: i.product_id ?? null,
    discount: i.discount ?? "0",
  }));
}

/** Format today as YYYY-MM-DD for the date input default. */
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function QuotationForm({ contactId, leadId, existing, onSaved, onCancel }: Props) {
  const { token } = useAuth();
  const isEdit = !!existing;

  const [lines, setLines] = useState<LineItem[]>(() => {
    if (existing) {
      return toLineItems(
        existing.items.map((i) => ({
          product_id: i.product_id,
          product_name: i.product_name,
          quantity: i.quantity,
          unit_price: i.unit_price,
          discount: i.discount,
        })),
      );
    }
    return [];
  });

  const [validUntil, setValidUntil] = useState(existing?.valid_until ?? "");
  const [terms, setTerms] = useState(existing?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefillLoading, setPrefillLoading] = useState(!isEdit);

  useEffect(() => {
    if (isEdit || !token) return;
    let cancelled = false;
    apiCall<ContactProduct[]>(token, "GET", `/contacts/${contactId}/products`)
      .then((rows) => {
        if (cancelled) return;
        setLines(
          rows.map((p) => ({
            _key: crypto.randomUUID(),
            product_id: p.product_id,
            product_name: p.product_name,
            quantity: String(p.quantity),
            unit_price: String(p.unit_price_snapshot),
            discount: "0",
          })),
        );
      })
      .catch(() => {/* user can add rows manually */})
      .finally(() => { if (!cancelled) setPrefillLoading(false); });
    return () => { cancelled = true; };
  }, [token, contactId, isEdit]);

  function validate(): string | null {
    if (lines.length === 0) return "Add at least one line item.";
    for (const l of lines) {
      if (!l.product_name.trim()) return "Every row needs a product name.";
      if (parseFloat(l.quantity) <= 0) return "Quantity must be greater than zero.";
      if (parseFloat(l.unit_price) < 0) return "Unit price cannot be negative.";
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valErr = validate();
    if (valErr) { setError(valErr); return; }
    if (!token) return;
    setError(null);
    setSaving(true);

    const items: QuotationItemCreate[] = lines.map((l) => ({
      product_id: l.product_id ?? undefined,
      product_name: l.product_name.trim(),
      quantity: l.quantity,
      unit_price: l.unit_price,
      discount: l.discount || "0",
    }));

    try {
      let result: QuotationResponse;
      if (isEdit) {
        result = await updateQuotation(token, existing.id, {
          items,
          notes: terms.trim() || null,
          valid_until: validUntil || null,
        });
      } else {
        result = await createQuotation(token, {
          contact_id: contactId,
          lead_id: leadId ?? null,
          items,
          notes: terms.trim() || null,
          valid_until: validUntil || null,
        });
      }
      onSaved(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Quote meta */}
      <div className={SECTION}>
        <h3 className={SECTION_TITLE}>Quote details</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-navy-700">Date</span>
            <div className={`${FIELD} flex items-center text-navy-500`} aria-label="Quote date (auto-set by server)">
              {todayISO()}
            </div>
          </div>
          <label className={LABEL}>
            Valid until
            <input
              type="date"
              className={FIELD}
              value={validUntil}
              min={todayISO()}
              onChange={(e) => setValidUntil(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* Line items */}
      <div className={SECTION}>
        <h3 className={SECTION_TITLE}>Products on quote</h3>
        {prefillLoading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-navy-500">
            <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>
            Loading products from contact…
          </div>
        ) : (
          <QuoteLineItems lines={lines} setLines={setLines} token={token ?? undefined} />
        )}
      </div>

      {/* Terms & Conditions */}
      <div className={SECTION}>
        <h3 className={SECTION_TITLE}>Terms & Conditions</h3>
        <label className="sr-only" htmlFor="quote-terms">Terms & Conditions</label>
        <textarea
          id="quote-terms"
          className={TEXTAREA}
          placeholder="Payment terms, delivery conditions, warranty, or anything the customer should know before accepting…"
          value={terms}
          onChange={(e) => setTerms(e.target.value)}
          rows={4}
        />
        <p className="mt-1.5 text-xs text-navy-500">This text appears in the PDF under Terms & Conditions.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-600">
          {error}
        </p>
      )}

      {/* Footer actions */}
      <div className="flex items-center justify-end gap-3 pb-2">
        <button type="button" onClick={onCancel} className={GHOST} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className={PRIMARY} disabled={saving || prefillLoading}>
          {saving ? (
            <span className="flex items-center gap-2">
              <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
              Saving…
            </span>
          ) : isEdit ? "Save changes" : "Save draft"}
        </button>
      </div>
    </form>
  );
}
