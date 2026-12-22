"use client";

/**
 * ContactProductsSection — the Products block in the contact detail modal.
 *
 * Lists the products on the contact (name, quantity, notes, price snapshot). Each row can be edited
 * (quantity and notes) or detached. Attach opens ContactProductPicker. Every change calls onChanged,
 * so the modal reloads this list and the timeline.
 */

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, toast } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { formatRupees } from "@/lib/shared/format";
import { SpinnerRow } from "@/components/Spinner";
import ContactProductPicker from "@/features/contacts/components/ContactProductPicker";
import {
  attachContactProduct,
  contactProductErrorMessage,
  detachContactProduct,
  listContactProducts,
  parseQuantity,
  updateContactProduct,
  type ContactProductLine,
} from "@/features/contacts/api/contactProducts";

type Props = {
  contactId: number;
  /** Changes whenever the modal reloads its data; the list is fetched again. */
  refreshKey: number;
  /** Called after an attach, edit or detach succeeds. */
  onChanged: () => void;
  canEdit: boolean;
};

export default function ContactProductsSection({ contactId, refreshKey, onChanged, canEdit }: Props) {
  const { token } = useAuth();
  const [lines, setLines] = useState<ContactProductLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listContactProducts(token, contactId)
      .then((rows) => {
        if (cancelled) return;
        setLines(rows);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(contactProductErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [contactId, token, refreshKey]);

  return (
    <section aria-label="Products" className="min-w-0 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-navy-900">
          Products of interest
          {lines.length > 0 && <span className="rounded-full bg-navy-100 px-1.5 text-xs font-medium tabular-nums text-navy-600">{lines.length}</span>}
        </h3>
        {canEdit && (
          <Button size="sm" onClick={() => setShowPicker(true)} leadingIcon={<Plus className="size-4" aria-hidden="true" />}>Attach product</Button>
        )}
      </div>

      {error && <p className="mb-2 text-sm text-danger-600">{error}</p>}
      {loading && <SpinnerRow label="Loading products…" />}
      {!loading && lines.length === 0 && (
        <p className="rounded-control border border-dashed border-navy-200 px-4 py-5 text-center text-sm text-navy-500">No products yet. Attach the ones this contact is interested in.</p>
      )}

      {lines.length > 0 && (
        <ul className="space-y-3">
          {lines.map((line) => (
            <ProductLine
              key={line.id}
              contactId={contactId}
              line={line}
              canEdit={canEdit}
              onChanged={onChanged}
              onError={setError}
            />
          ))}
        </ul>
      )}

      {showPicker && (
        <ContactProductPicker
          attachedProductIds={lines.map((l) => l.product_id)}
          onConfirm={async ({ product, quantity, notes }) => {
            if (!token) return;
            await attachContactProduct(token, contactId, { product_id: product.id, quantity, notes });
            setShowPicker(false);
            onChanged();
          }}
          onCancel={() => setShowPicker(false)}
        />
      )}
    </section>
  );
}

// ── One product line ───────────────────────────────────────────────────────────

function ProductLine({
  contactId,
  line,
  canEdit,
  onChanged,
  onError,
}: {
  contactId: number;
  line: ContactProductLine;
  canEdit: boolean;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const { token } = useAuth();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  function startEdit() {
    setQuantity(String(Number(line.quantity)));
    setNotes(line.notes ?? "");
    setFormError("");
    setEditing(true);
  }

  async function save() {
    if (!token) return;
    const parsed = parseQuantity(quantity);
    if (parsed === null) {
      setFormError("Quantity must be more than zero, with up to two decimals.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      await updateContactProduct(token, contactId, line.product_id, { quantity: parsed, notes: notes.trim() || null });
      setEditing(false);
      toast.success("Product updated.");
      onChanged();
    } catch (err) {
      setFormError(contactProductErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function detach() {
    if (!token) return;
    setBusy(true);
    try {
      await detachContactProduct(token, contactId, line.product_id);
      onChanged();
    } catch (err) {
      onError(contactProductErrorMessage(err));
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <li className="rounded-xl border border-navy-100 bg-navy-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-navy-900">
            {line.product_name}
            {!line.product_is_active && <span className="ml-2 rounded-full bg-navy-100 px-2 py-0.5 text-[11px] font-semibold text-navy-600">Inactive</span>}
          </p>
          {line.product_sku && <p className="text-xs text-navy-400">SKU {line.product_sku}</p>}
          {line.notes && <p className="mt-1 whitespace-pre-line text-sm text-navy-700">{line.notes}</p>}
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className="font-semibold tabular-nums text-navy-900">Qty {Number(line.quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>
          <p className="text-xs tabular-nums text-navy-500">{formatRupees(line.unit_price_snapshot)} each</p>
        </div>
      </div>

      {editing && (
        <div className="mt-3 grid gap-3 border-t border-navy-100 pt-3 sm:grid-cols-[120px_1fr]">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-navy-700">Quantity</span>
            <input
              type="text" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)}
              className="h-9 w-full rounded-control border border-navy-200 px-3 text-sm tabular-nums outline-none focus:border-brand-600"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-navy-700">Notes</span>
            <input
              type="text" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
              className="h-9 w-full rounded-control border border-navy-200 px-3 text-sm outline-none focus:border-brand-600"
            />
          </label>
          {formError && <p className="text-xs text-danger-600 sm:col-span-2">{formError}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setEditing(false)} disabled={busy}
              className="h-8 rounded-control border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-700 hover:bg-navy-100 disabled:opacity-50">
              Cancel
            </button>
            <button type="button" onClick={() => void save()} disabled={busy}
              className="h-8 rounded-control bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      )}

      {!editing && canEdit && (
        <div className="mt-2 flex items-center justify-end gap-3">
          {confirming ? (
            <span className="flex items-center gap-1.5 text-xs">
              <span className="text-danger-600">Remove from contact?</span>
              <button type="button" onClick={() => void detach()} disabled={busy} className="rounded-md bg-danger-600 px-2 py-0.5 font-semibold text-white disabled:opacity-50">Yes</button>
              <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="rounded-md border border-navy-200 px-2 py-0.5">No</button>
            </span>
          ) : (
            <>
              <button type="button" onClick={startEdit} className="text-xs font-semibold text-brand-700 hover:underline">Edit</button>
              <button type="button" onClick={() => setConfirming(true)} className="text-xs font-semibold text-danger-600 hover:underline">Detach</button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
