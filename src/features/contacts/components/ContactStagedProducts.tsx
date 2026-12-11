"use client";

/**
 * ContactStagedProducts — the Products block on the Add contact form.
 *
 * The contact does not exist yet, so the chosen products are only held here. The form attaches them
 * right after the contact is created (see useContactEditor.saveContact).
 */

import { useState } from "react";
import { formatRupees } from "@/lib/shared/format";
import ContactProductPicker from "@/features/contacts/components/ContactProductPicker";
import type { StagedProduct } from "@/features/contacts/api/contactProducts";

type Props = {
  items: StagedProduct[];
  onAdd: (item: StagedProduct) => void;
  onRemove: (productId: number) => void;
};

export default function ContactStagedProducts({ items, onAdd, onRemove }: Props) {
  const [picking, setPicking] = useState(false);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-navy-700">Products · {items.length}</span>
        <button type="button" onClick={() => setPicking(true)}
          className="inline-flex h-8 items-center rounded-control border border-navy-200 bg-white px-3 text-[13px] font-medium text-navy-800 shadow-card hover:border-navy-300 hover:bg-navy-50">
          Add product
        </button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-control border border-dashed border-navy-200 px-4 py-4 text-center text-xs text-navy-500">
          No products yet. The products you add here are attached when the contact is saved.
        </p>
      ) : (
        <ul className="divide-y divide-navy-100 rounded-control border border-navy-100">
          {items.map((item) => (
            <li key={item.product_id} className="flex items-start justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-navy-900">{item.product_name}</p>
                {item.notes && <p className="mt-0.5 text-xs text-navy-500">{item.notes}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-3 text-right text-sm">
                <div>
                  <p className="font-semibold tabular-nums text-navy-900">Qty {Number(item.quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>
                  <p className="text-xs tabular-nums text-navy-500">{formatRupees(item.unit_price)} each</p>
                </div>
                <button type="button" onClick={() => onRemove(item.product_id)} className="text-xs font-semibold text-danger-600 hover:underline">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {picking && (
        <ContactProductPicker
          attachedProductIds={items.map((item) => item.product_id)}
          confirmLabel="Add"
          onCancel={() => setPicking(false)}
          onConfirm={({ product, quantity, notes }) => {
            onAdd({
              product_id: product.id,
              product_name: product.name,
              product_sku: product.sku,
              unit_price: product.offer_price ?? product.price,
              quantity,
              notes,
            });
            setPicking(false);
          }}
        />
      )}
    </section>
  );
}
