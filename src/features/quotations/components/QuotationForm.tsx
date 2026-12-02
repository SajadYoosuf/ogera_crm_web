"use client";

/**
 * QuotationForm — create or edit a quote draft.
 *
 * On create (no existing quote): pre-loads the contact's products as line items.
 * On edit: starts from the quote's current items.
 * Submits via createQuotation or updateQuotation and calls onSaved with the result.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiCall } from "@/lib/api/auth";
import { createQuotation, updateQuotation } from "../api/quotations";
import { QuoteLineItems, type LineItem } from "./QuoteLineItems";
import type { QuotationItemCreate, QuotationResponse } from "../types";

/** Shape of one row from GET /contacts/{id}/products (plain array, not wrapped). */
type ContactProduct = {
  product_id: number;
  product_name: string;
  quantity: string;
  unit_price_snapshot: string;
};

type Props = {
  contactId: number;
  leadId?: number | null;
  /** If provided, we are editing this existing draft. */
  existing?: QuotationResponse;
  onSaved: (quote: QuotationResponse) => void;
  onCancel: () => void;
};

const LABEL = "flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]";
const FIELD =
  "h-10 rounded-lg border border-[#E5E7EA] bg-white px-3 text-sm text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 disabled:bg-[#F9FAFB]";
const TEXTAREA =
  "min-h-[72px] w-full rounded-lg border border-[#E5E7EA] bg-white px-3 py-2 text-sm text-[#1A1C21] outline-none resize-y focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 disabled:bg-[#F9FAFB]";
const PRIMARY =
  "inline-flex h-10 items-center justify-center rounded-lg bg-[#0E4D3A] px-5 text-sm font-semibold text-white hover:bg-[#0A3A2B] transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";
const GHOST =
  "inline-flex h-10 items-center justify-center rounded-lg border border-[#E5E7EA] bg-white px-5 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F4FBF7] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]";

function toLineItems(items: QuotationItemCreate[]): LineItem[] {
  return items.map((i) => ({
    ...i,
    _key: crypto.randomUUID(),
    product_id: i.product_id ?? null,
    discount: i.discount ?? "0",
  }));
}

export function QuotationForm({ contactId, leadId, existing, onSaved, onCancel }: Props) {
  const { token } = useAuth();
  const isEdit = !!existing;

  const [lines, setLines] = useState<LineItem[]>(() => {
    if (existing) return toLineItems(existing.items.map((i) => ({ product_id: i.product_id, product_name: i.product_name, quantity: i.quantity, unit_price: i.unit_price, discount: i.discount })));
    return [];
  });
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [validUntil, setValidUntil] = useState(existing?.valid_until ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prefillLoading, setPrefillLoading] = useState(!isEdit);

  // Pre-load contact products when creating a new quote.
  useEffect(() => {
    if (isEdit || !token) return;
    let cancelled = false;
    // Backend returns a plain array (list[ContactProductLineResponse]), not {items:[]}.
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
      .catch(() => { /* ignore — user can add rows manually */ })
      .finally(() => { if (!cancelled) setPrefillLoading(false); });
    return () => { cancelled = true; };
  }, [token, contactId, isEdit]);

  const validate = (): string | null => {
    if (lines.length === 0) return "Add at least one line item.";
    for (const l of lines) {
      if (!l.product_name.trim()) return "Every row needs a product name.";
      if (parseFloat(l.quantity) <= 0) return "Quantity must be greater than zero.";
      if (parseFloat(l.unit_price) < 0) return "Unit price cannot be negative.";
    }
    return null;
  };

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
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
        result = await updateQuotation(token, existing.id, { items, notes: notes || null, valid_until: validUntil || null });
      } else {
        result = await createQuotation(token, { contact_id: contactId, lead_id: leadId ?? null, items, notes: notes || null, valid_until: validUntil || null });
      }
      onSaved(result);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {prefillLoading && (
        <p className="text-sm text-[#6B7080]">Loading contact products…</p>
      )}

      <div>
        <h3 className="mb-3 text-sm font-semibold text-[#1A1C21]">Line items</h3>
        <QuoteLineItems lines={lines} setLines={setLines} token={token ?? undefined} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Valid until (optional)
          <input type="date" className={FIELD} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
        </label>
      </div>

      <label className={LABEL}>
        Notes (optional)
        <textarea className={TEXTAREA} placeholder="Terms, conditions or anything else the customer should see…" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex items-center justify-end gap-3">
        <button type="button" onClick={onCancel} className={GHOST} disabled={saving}>Cancel</button>
        <button type="submit" className={PRIMARY} disabled={saving || prefillLoading}>
          {saving ? "Saving…" : isEdit ? "Save changes" : "Save draft"}
        </button>
      </div>
    </form>
  );
}
