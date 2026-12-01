"use client";

/**
 * ContactProductPicker — choose one product with a quantity and notes, then hand it to `onConfirm`.
 *
 * The caller decides what happens: the contact detail and edit form on an existing contact attach it
 * straight away; the Add contact form holds it until the contact is saved.
 *
 * Lists active products only, searchable by name or SKU.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useDialog } from "@/features/leads/hooks/useDialog";
import { listProducts, type ProductListItem } from "@/features/products/api/products";
import { contactProductErrorMessage, parseQuantity } from "@/features/contacts/api/contactProducts";
import { formatRupees } from "@/lib/shared/format";
import { SpinnerRow } from "@/components/Spinner";

export type ProductSelection = {
  product: ProductListItem;
  /** Quantity as a string with at most two decimals, ready to send. */
  quantity: string;
  notes: string | null;
};

type Props = {
  /** Product ids already on the contact (or already held in the form). */
  attachedProductIds: number[];
  /** Called with the chosen product. Throw to keep the picker open and show the message. */
  onConfirm: (selection: ProductSelection) => Promise<void> | void;
  onCancel: () => void;
  confirmLabel?: string;
};

export default function ContactProductPicker({ attachedProductIds, onConfirm, onCancel, confirmLabel = "Attach" }: Props) {
  const { token } = useAuth();
  const [saving, setSaving] = useState(false);
  const dialogRef = useDialog<HTMLElement>(onCancel, { busy: saving });

  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listProducts(token, { q: term || undefined, active: true, limit: 50 })
      .then((res) => {
        if (cancelled) return;
        setProducts(res.items);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(contactProductErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token, term]);

  const parsedQuantity = parseQuantity(quantity);
  const canSave = selected !== null && parsedQuantity !== null && !saving;

  async function save() {
    if (!selected || parsedQuantity === null) return;
    setSaving(true);
    setError("");
    try {
      await onConfirm({ product: selected, quantity: parsedQuantity, notes: notes.trim() || null });
    } catch (err) {
      setError(contactProductErrorMessage(err));
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center p-0 sm:items-center sm:p-4 bg-[rgba(17,18,20,0.45)] backdrop-blur-[3px]"
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onCancel(); }}
    >
      <section
        ref={dialogRef} tabIndex={-1}
        role="dialog" aria-modal="true" aria-labelledby="contact-product-picker-title"
        className="flex max-h-[90dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl bg-white shadow-[0_24px_64px_rgba(16,24,40,0.28)] outline-none"
      >
        <div className="shrink-0 border-b border-[#EFEFF2] px-6 py-4">
          <h2 id="contact-product-picker-title" className="text-[17px] font-bold text-[#1A1C21]">Add product</h2>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-[#3A3E4A]">Search products</span>
            <input
              type="search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or SKU"
              className="h-10 w-full rounded-[8px] border border-[#DEE1E5] px-3 text-sm outline-none focus:border-[#0E4D3A]"
            />
          </label>

          <div className="max-h-[240px] overflow-y-auto rounded-xl border border-[#EFEFF2]" role="listbox" aria-label="Products">
            {loading && <SpinnerRow label="Loading products…" />}
            {!loading && products.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-gray-500">No active products match.</p>
            )}
            {!loading && products.map((p) => {
              const isSelected = p.id === selected?.id;
              const alreadyAttached = attachedProductIds.includes(p.id);
              return (
                <button
                  key={p.id} type="button" role="option" aria-selected={isSelected}
                  onClick={() => setSelected(p)}
                  className={`flex w-full items-center justify-between gap-3 border-b border-[#F0F0F3] px-4 py-2.5 text-left last:border-0 ${
                    isSelected ? "bg-[#E7F5EE]" : "hover:bg-[#F7F7F9]"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#1A1C21]">{p.name}</span>
                    {p.sku && <span className="block text-xs text-[#8A8F9C]">SKU {p.sku}</span>}
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums text-[#3A3E4A]">
                    {formatRupees(p.offer_price ?? p.price)}
                    {alreadyAttached && <span className="block text-[11px] font-semibold text-amber-700">Already added</span>}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#3A3E4A]">Quantity</span>
              <input
                type="text" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)}
                aria-invalid={parsedQuantity === null}
                className="h-10 w-full rounded-[8px] border border-[#DEE1E5] px-3 text-sm tabular-nums outline-none focus:border-[#0E4D3A] aria-[invalid=true]:border-rose-400"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-[#3A3E4A]">Notes <span className="font-normal text-[#8A8F9C]">(optional)</span></span>
              <input
                type="text" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
                className="h-10 w-full rounded-[8px] border border-[#DEE1E5] px-3 text-sm outline-none focus:border-[#0E4D3A]"
              />
            </label>
          </div>
          {parsedQuantity === null && (
            <p className="-mt-2 text-xs text-rose-600">Quantity must be more than zero, with up to two decimals.</p>
          )}

          {error && <p className="text-sm text-red-500">{error}</p>}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-[#EFEFF2] px-6 py-4">
          <button type="button" onClick={onCancel} disabled={saving}
            className="h-9 rounded-[8px] border border-[#DEE1E5] bg-white px-4 text-sm font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5] disabled:opacity-50">
            Cancel
          </button>
          <button type="button" onClick={() => void save()} disabled={!canSave}
            className="h-9 rounded-[8px] bg-[#0E4D3A] px-4 text-sm font-semibold text-white hover:bg-[#0B3E2F] disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Saving…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
