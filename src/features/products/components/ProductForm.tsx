"use client";

/**
 * ProductForm — the one add/edit form for products. Used by Settings → Products & Fields and by /dashboard/products.
 *
 * Core fields: name, price, offer price, SKU, description, active.
 * Then one input per ACTIVE product field definition (text, number, yes/no, dropdown).
 *
 * The server replaces the whole data bag on save, so keys that are not shown here (inactive fields)
 * are carried over from the product unchanged.
 */

import { useState, type FormEvent } from "react";
import { createProduct, updateProduct, type Product, type ProductData } from "@/features/products/api/products";
import type { ProductFieldDefinition } from "@/features/settings/api/fields";
import { Icon, errorText, accentButton, secondaryButton } from "@/components/settings/ui";

const inputClass =
  "h-10 w-full rounded-[8px] border border-[#D8DAE0] bg-white px-3 text-sm text-[#1A1C21] placeholder:text-[#9AA0AC] focus:border-[#0E4D3A] focus:outline-none focus:ring-2 focus:ring-[#0E4D3A]/20 disabled:opacity-60";
const labelClass = "text-xs font-semibold text-[#6B7080]";
const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

type Props = {
  token: string;
  /** null = add a new product */
  product: Product | null;
  /** Active product field definitions, in display order */
  fields: ProductFieldDefinition[];
  onSaved: (product: Product) => void;
  onClose: () => void;
};

type FieldValues = Record<string, string | boolean>;

function initialValues(product: Product | null, fields: ProductFieldDefinition[]): FieldValues {
  const values: FieldValues = {};
  for (const f of fields) {
    const raw = product?.data?.[f.field_name];
    if (f.field_type === "boolean") values[f.field_name] = raw === true;
    else values[f.field_name] = raw === undefined || raw === null ? "" : String(raw);
  }
  return values;
}

/** Turns the form's strings into the typed data bag the server expects. Empty values are left out. */
function buildData(fields: ProductFieldDefinition[], values: FieldValues, original: ProductData): ProductData {
  const data: ProductData = { ...original };
  for (const f of fields) {
    const v = values[f.field_name];
    delete data[f.field_name];
    if (f.field_type === "boolean") {
      data[f.field_name] = v === true;
    } else if (typeof v === "string" && v.trim() !== "") {
      data[f.field_name] = f.field_type === "number" ? Number(v) : v.trim();
    }
  }
  return data;
}

export default function ProductForm({ token, product, fields, onSaved, onClose }: Props) {
  const isEdit = product !== null;
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price ?? "");
  const [offerPrice, setOfferPrice] = useState(product?.offer_price ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [values, setValues] = useState<FieldValues>(() => initialValues(product, fields));
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const priceNumber = Number(price);
  const offerNumber = Number(offerPrice);
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Enter a product name.";
  if (!price.trim()) errors.price = "Enter a price.";
  else if (!MONEY_PATTERN.test(price.trim())) errors.price = "Use a number with up to 2 decimals.";
  if (offerPrice.trim()) {
    if (!MONEY_PATTERN.test(offerPrice.trim())) errors.offerPrice = "Use a number with up to 2 decimals.";
    else if (price.trim() && MONEY_PATTERN.test(price.trim()) && offerNumber > priceNumber)
      errors.offerPrice = "The offer price cannot be more than the price.";
  }
  for (const f of fields) {
    const v = values[f.field_name];
    if (f.is_required && f.field_type !== "boolean" && (typeof v !== "string" || !v.trim())) {
      errors[f.field_name] = `Enter ${f.field_label.toLowerCase()}.`;
    }
    if (f.field_type === "number" && typeof v === "string" && v.trim() && Number.isNaN(Number(v))) {
      errors[f.field_name] = "Enter a number.";
    }
  }
  const hasErrors = Object.keys(errors).length > 0;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    setServerError("");
    if (hasErrors) return;

    const data = buildData(fields, values, product?.data ?? {});
    const body = {
      name: name.trim(),
      price: price.trim(),
      offer_price: offerPrice.trim() || null,
      sku: sku.trim() || null,
      description: description.trim() || null,
      is_active: isActive,
      data,
    };

    setSubmitting(true);
    try {
      const saved = isEdit ? await updateProduct(token, product.id, body) : await createProduct(token, body);
      onSaved(saved);
    } catch (caught) {
      setServerError(errorText(caught, "Could not save the product. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  const shownError = (key: string) => (showErrors ? errors[key] : undefined);

  return (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <section
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl"
      >
        <header className="flex items-center justify-between border-b border-[#E5E7EA] px-5 py-4">
          <h2 id="product-form-title" className="text-[16px] font-bold text-[#1A1C21]">
            {isEdit ? "Edit product" : "Add product"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#8A8F9C] hover:bg-gray-100">
            <Icon className="h-4 w-4"><path d="M18 6 6 18M6 6l12 12" /></Icon>
          </button>
        </header>

        <form onSubmit={(e) => void submit(e)} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <Field label="Product name" required error={shownError("name")}>
              <input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className={inputClass} aria-invalid={!!shownError("name")} />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Price" required error={shownError("price")}>
                <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" className={inputClass} aria-invalid={!!shownError("price")} />
              </Field>
              <Field label="Offer price" error={shownError("offerPrice")}>
                <input inputMode="decimal" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="Optional" className={inputClass} aria-invalid={!!shownError("offerPrice")} />
              </Field>
            </div>

            <Field label="SKU" hint="Optional code used to find the product">
              <input value={sku} maxLength={64} onChange={(e) => setSku(e.target.value)} className={inputClass} />
            </Field>

            <Field label="Description">
              <textarea value={description} rows={3} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-[8px] border border-[#D8DAE0] bg-white px-3 py-2 text-sm text-[#1A1C21] focus:border-[#0E4D3A] focus:outline-none focus:ring-2 focus:ring-[#0E4D3A]/20" />
            </Field>

            {fields.length > 0 && (
              <div className="space-y-4 border-t border-[#E5E7EA] pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#9AA0AC]">Product details</p>
                {fields.map((f) => (
                  <DynamicField
                    key={f.id}
                    def={f}
                    value={values[f.field_name]}
                    error={shownError(f.field_name)}
                    onChange={(next) => setValues((prev) => ({ ...prev, [f.field_name]: next }))}
                  />
                ))}
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm font-medium text-[#3A3E4A]">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" />
              Active (can be added to contacts)
            </label>

            {serverError && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
                {serverError}
              </p>
            )}
          </div>

          <footer className="flex justify-end gap-2 border-t border-[#E5E7EA] px-5 py-4">
            <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
            <button type="submit" disabled={submitting || (showErrors && hasErrors)} className={accentButton}>
              {submitting ? "Saving…" : isEdit ? "Save changes" : "Add product"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function Field({ label, required, hint, error, children }: { label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className={labelClass}>
        {label}
        {required && <span className="text-rose-600"> *</span>}
      </span>
      {children}
      {error ? <span className="block text-xs font-medium text-rose-600">{error}</span> : hint ? <span className="block text-[11px] text-[#9AA0AC]">{hint}</span> : null}
    </label>
  );
}

function DynamicField({
  def,
  value,
  error,
  onChange,
}: {
  def: ProductFieldDefinition;
  value: string | boolean | undefined;
  error?: string;
  onChange: (next: string | boolean) => void;
}) {
  if (def.field_type === "boolean") {
    return (
      <label className="flex items-center gap-2.5 text-sm font-medium text-[#3A3E4A]">
        <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#0E4D3A]" />
        {def.field_label}
      </label>
    );
  }

  if (def.field_type === "dropdown") {
    return (
      <Field label={def.field_label} required={def.is_required} error={error}>
        <select value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} className={inputClass} aria-invalid={!!error}>
          <option value="">Select…</option>
          {(def.options ?? []).map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </Field>
    );
  }

  return (
    <Field label={def.field_label} required={def.is_required} error={error}>
      <input
        type="text"
        inputMode={def.field_type === "number" ? "decimal" : undefined}
        value={typeof value === "string" ? value : ""}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
        aria-invalid={!!error}
      />
    </Field>
  );
}
