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
import { Button, Checkbox, Input, Modal, Textarea } from "@/components/ui";
import SelectField from "@/components/SelectField";
import { errorText } from "@/components/settings/ui";

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
// GST rate in percent (0 to 100, up to 2 decimals) and an HSN code of 4 to 8 digits. Both are optional.
const RATE_PATTERN = /^\d{1,3}(\.\d{1,2})?$/;
const HSN_PATTERN = /^\d{4,8}$/;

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
  const [gstRate, setGstRate] = useState(product?.gst_rate ?? "");
  const [hsnCode, setHsnCode] = useState(product?.hsn_code ?? "");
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
  if (gstRate.trim() && (!RATE_PATTERN.test(gstRate.trim()) || Number(gstRate) > 100)) errors.gstRate = "Enter a rate from 0 to 100.";
  if (hsnCode.trim() && !HSN_PATTERN.test(hsnCode.trim())) errors.hsnCode = "HSN is 4 to 8 digits.";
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
      gst_rate: gstRate.trim() || null,
      hsn_code: hsnCode.trim() || null,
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
    <Modal
      open
      onClose={onClose}
      busy={submitting}
      title={isEdit ? "Edit product" : "Add product"}
      description={isEdit ? undefined : "Add a product to the catalogue so it can be attached to contacts."}
      footer={
        <>
          <Button disabled={submitting} onClick={onClose}>Cancel</Button>
          <Button type="submit" form="product-form" variant="primary" loading={submitting} disabled={showErrors && hasErrors}>
            {submitting ? "Saving…" : isEdit ? "Save changes" : "Add product"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        <Input label="Product name" required data-autofocus value={name} maxLength={120} onChange={(e) => setName(e.target.value)} error={shownError("name")} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Price" required leading="₹" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" error={shownError("price")} />
          <Input label="Offer price" leading="₹" inputMode="decimal" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="Optional" error={shownError("offerPrice")} />
        </div>

        <Input label="SKU" hint="Optional code used to find the product" value={sku} maxLength={64} onChange={(e) => setSku(e.target.value)} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="GST rate (%)" inputMode="decimal" value={gstRate} onChange={(e) => setGstRate(e.target.value)} placeholder="Optional, e.g. 18" hint="Used on bills when GST is on. Leave empty to use the company rate." error={shownError("gstRate")} />
          <Input label="HSN code" inputMode="numeric" value={hsnCode} maxLength={8} onChange={(e) => setHsnCode(e.target.value)} placeholder="Optional" hint="4 to 8 digits, printed on tax invoices." error={shownError("hsnCode")} />
        </div>
        <Textarea label="Description" value={description} rows={3} onChange={(e) => setDescription(e.target.value)} />

        {fields.length > 0 && (
          <div className="space-y-4 border-t border-navy-100 pt-4">
            <h3 className="text-[13px] font-semibold text-navy-900">Product details</h3>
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

        <Checkbox label="Active" description="Active products can be added to contacts." checked={isActive} onCheckedChange={setIsActive} />

        {serverError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3.5 py-2.5 text-sm font-medium text-danger-600">{serverError}</p>}
      </form>
    </Modal>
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
    return <Checkbox label={def.field_label} checked={value === true} onCheckedChange={onChange} />;
  }

  if (def.field_type === "dropdown") {
    return (
      <SelectField
        label={def.is_required ? `${def.field_label} *` : def.field_label}
        value={typeof value === "string" ? value : ""}
        onChange={onChange}
        placeholder="Select…"
        options={[{ value: "", label: "Select…" }, ...(def.options ?? []).map((opt) => ({ value: opt, label: opt }))]}
      />
    );
  }

  return (
    <Input
      label={def.field_label}
      required={def.is_required}
      type="text"
      inputMode={def.field_type === "number" ? "decimal" : undefined}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      error={error}
    />
  );
}
