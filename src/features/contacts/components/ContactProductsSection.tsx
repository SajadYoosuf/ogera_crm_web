"use client";

/**
 * ContactProductsSection — the Products block in the contact detail modal.
 *
 * Lists the products on the contact (name, quantity, notes, price snapshot). Each row can be edited
 * (quantity and notes) or detached. Attach opens ContactProductPicker. Every change calls onChanged,
 * so the modal reloads this list and the timeline.
 */

import { useEffect, useState } from "react";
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
    <section className="min-w-0">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#6B7080]">Products · {lines.length}</h3>
        {canEdit && (
          <button type="button" onClick={() => setShowPicker(true)}
            className="h-8 rounded-lg bg-[#0E4D3A] px-3 text-xs font-semibold text-white hover:bg-[#0B3E2F]">
            Attach product
          </button>
        )}
      </div>

      {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
      {loading && <SpinnerRow label="Loading products…" />}
      {!loading && lines.length === 0 && (
        <p className="rounded-xl border border-dashed border-[#DEE1E5] px-4 py-6 text-center text-sm text-gray-500">No products attached yet.</p>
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
    <li className="rounded-xl border border-[#EFEFF2] bg-[#FAFAFA] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#1A1C21]">
            {line.product_name}
            {!line.product_is_active && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">Inactive</span>}
          </p>
          {line.product_sku && <p className="text-xs text-[#8A8F9C]">SKU {line.product_sku}</p>}
          {line.notes && <p className="mt-1 whitespace-pre-line text-sm text-[#3A3E4A]">{line.notes}</p>}
        </div>
        <div className="shrink-0 text-right text-sm">
          <p className="font-semibold tabular-nums text-[#1A1C21]">Qty {Number(line.quantity).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>
          <p className="text-xs tabular-nums text-[#6B7080]">{formatRupees(line.unit_price_snapshot)} each</p>
        </div>
      </div>

      {editing && (
        <div className="mt-3 grid gap-3 border-t border-[#EFEFF2] pt-3 sm:grid-cols-[120px_1fr]">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#3A3E4A]">Quantity</span>
            <input
              type="text" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)}
              className="h-9 w-full rounded-[8px] border border-[#DEE1E5] px-3 text-sm tabular-nums outline-none focus:border-[#0E4D3A]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[#3A3E4A]">Notes</span>
            <input
              type="text" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500}
              className="h-9 w-full rounded-[8px] border border-[#DEE1E5] px-3 text-sm outline-none focus:border-[#0E4D3A]"
            />
          </label>
          {formError && <p className="text-xs text-red-500 sm:col-span-2">{formError}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" onClick={() => setEditing(false)} disabled={busy}
              className="h-8 rounded-[8px] border border-[#DEE1E5] bg-white px-3 text-xs font-semibold text-[#3A3E4A] hover:bg-[#F3F3F5] disabled:opacity-50">
              Cancel
            </button>
            <button type="button" onClick={() => void save()} disabled={busy}
              className="h-8 rounded-[8px] bg-[#0E4D3A] px-3 text-xs font-semibold text-white hover:bg-[#0B3E2F] disabled:opacity-50">
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      )}

      {!editing && canEdit && (
        <div className="mt-2 flex items-center justify-end gap-3">
          {confirming ? (
            <span className="flex items-center gap-1.5 text-xs">
              <span className="text-red-700">Remove from contact?</span>
              <button type="button" onClick={() => void detach()} disabled={busy} className="rounded-md bg-red-600 px-2 py-0.5 font-semibold text-white disabled:opacity-50">Yes</button>
              <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="rounded-md border border-gray-200 px-2 py-0.5">No</button>
            </span>
          ) : (
            <>
              <button type="button" onClick={startEdit} className="text-xs font-semibold text-[#0E4D3A] hover:underline">Edit</button>
              <button type="button" onClick={() => setConfirming(true)} className="text-xs font-semibold text-red-600 hover:underline">Detach</button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
