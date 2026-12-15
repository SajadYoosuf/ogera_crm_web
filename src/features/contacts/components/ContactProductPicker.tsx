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
import { Button, Input, Modal } from "@/components/ui";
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
    <Modal
      open
      onClose={onCancel}
      busy={saving}
      title="Add product"
      footer={
        <>
          <Button disabled={saving} onClick={onCancel}>Cancel</Button>
          <Button variant="primary" loading={saving} disabled={!canSave && !saving} onClick={() => void save()}>{saving ? "Saving…" : confirmLabel}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input type="search" label="Search products" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or SKU" />

        <div className="max-h-[240px] overflow-y-auto rounded-control border border-navy-200" role="listbox" aria-label="Products">
          {loading && <SpinnerRow label="Loading products…" />}
          {!loading && products.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-navy-500">No active products match.</p>
          )}
          {!loading && products.map((p) => {
            const isSelected = p.id === selected?.id;
            const alreadyAttached = attachedProductIds.includes(p.id);
            return (
              <button
                key={p.id} type="button" role="option" aria-selected={isSelected}
                onClick={() => setSelected(p)}
                className={`flex min-h-11 w-full items-center justify-between gap-3 border-b border-navy-100 px-4 py-2.5 text-left transition-colors last:border-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35 ${
                  isSelected ? "bg-brand-50 shadow-[inset_3px_0_0_var(--color-brand-600)]" : "hover:bg-navy-50"
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-navy-900">{p.name}</span>
                  {p.sku && <span className="block text-xs text-navy-500">SKU {p.sku}</span>}
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums text-navy-700">
                  {formatRupees(p.offer_price ?? p.price)}
                  {alreadyAttached && <span className="block text-[11px] font-semibold text-warning-600">Already added</span>}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <Input
            label="Quantity" type="text" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)}
            className="tabular-nums"
            error={parsedQuantity === null ? "Quantity must be more than zero, with up to two decimals." : undefined}
          />
          <Input label="Notes" hint="Optional" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </div>

        {error && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-600">{error}</p>}
      </div>
    </Modal>
  );
}
