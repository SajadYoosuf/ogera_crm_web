"use client";

/**
 * /dashboard/products/new and /dashboard/products/[id]/edit — add or change a product on its own page.
 * The dark panel shows what a customer will pay as the prices are typed. Admin and manager only.
 *
 * The server replaces the whole data bag on save, so keys that are not shown here (inactive fields)
 * are carried over from the product unchanged.
 */

import { useMarkFormSaved } from "@/components/FreshForm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import SelectField from "@/components/SelectField";
import { errorText } from "@/components/settings/ui";
import { Button, Checkbox, EmptyState, ErrorState, Input, Skeleton, Switch, Textarea, buttonClass, cn, toast } from "@/components/ui";
import { RECORD_BAND } from "@/components/ui/Record";
import type { ProductFieldDefinition } from "@/features/settings/api/fields";
import { formatRupees } from "@/lib/shared/format";
import { createProduct, updateProduct, type Product, type ProductData } from "./api/products";
import { pricing } from "./components/PriceTag";
import { useCanManageProducts, useProduct } from "./shared";

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;
const CARD = "space-y-4 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:p-5";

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

function Shell({ title, back, children }: { title: string; back: string; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">{title}</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href={back} label={back === "/dashboard/products" ? "Back to products" : "Back to product"} />
      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">{children}</main>
    </div>
  );
}

/** id null = add a new product. */
export default function ProductFormView({ id }: { id: number | null }) {
  const { token, product, fields, ready, error, retry } = useProduct(id);
  const canManage = useCanManageProducts();
  const back = id === null ? "/dashboard/products" : `/dashboard/products/${id}`;

  return (
    <Shell title={id === null ? "New product" : "Edit product"} back={back}>
      {!canManage ? (
        <EmptyState icon="inbox" title="Only admins and managers can change products" action={<Link href="/dashboard/products" className={buttonClass("secondary")}>See the price list</Link>} />
      ) : error ? (
        <ErrorState title="Couldn't open this product" description={error} onRetry={retry} />
      ) : !ready || !token ? (
        <div className="space-y-4" role="status" aria-label="Loading"><Skeleton className="h-52 w-full" /><Skeleton className="h-32 w-full" /></div>
      ) : (
        <Fields token={token} product={product} fields={fields} back={back} />
      )}
    </Shell>
  );
}

function Fields({ token, product, fields, back }: { token: string; product: Product | null; fields: ProductFieldDefinition[]; back: string }) {
  const router = useRouter();
  const markSaved = useMarkFormSaved();
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? String(Number(product.price)) : "");
  const [offerPrice, setOfferPrice] = useState(product?.offer_price ? String(Number(product.offer_price)) : "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [values, setValues] = useState<FieldValues>(() => initialValues(product, fields));
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const priceOk = MONEY_PATTERN.test(price.trim());
  const offerOk = MONEY_PATTERN.test(offerPrice.trim());
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Enter a product name.";
  if (!price.trim()) errors.price = "Enter a price.";
  else if (!priceOk) errors.price = "Use a number with up to 2 decimals.";
  if (offerPrice.trim()) {
    if (!offerOk) errors.offerPrice = "Use a number with up to 2 decimals.";
    else if (priceOk && Number(offerPrice) > Number(price)) errors.offerPrice = "The offer price cannot be more than the price.";
  }
  for (const f of fields) {
    const v = values[f.field_name];
    if (f.is_required && f.field_type !== "boolean" && (typeof v !== "string" || !v.trim())) errors[f.field_name] = `Enter ${f.field_label.toLowerCase()}.`;
    if (f.field_type === "number" && typeof v === "string" && v.trim() && Number.isNaN(Number(v))) errors[f.field_name] = "Enter a number.";
  }
  const shown = (key: string) => (showErrors ? errors[key] : undefined);
  const view = pricing(priceOk ? price : 0, offerOk ? offerPrice : null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setShowErrors(true);
    setServerError("");
    if (Object.keys(errors).length > 0) { setServerError("Fix the marked fields, then save."); return; }

    const body = {
      name: name.trim(),
      price: price.trim(),
      offer_price: offerPrice.trim() || null,
      sku: sku.trim() || null,
      description: description.trim() || null,
      is_active: isActive,
      data: buildData(fields, values, product?.data ?? {}),
    };

    setSubmitting(true);
    try {
      const saved = product ? await updateProduct(token, product.id, body) : await createProduct(token, body);
      toast.success(product ? `"${saved.name}" saved.` : `"${saved.name}" added.`);
      markSaved();
      router.push(`/dashboard/products/${saved.id}`);
    } catch (caught) {
      setServerError(errorText(caught, "Could not save the product. Please try again."));
      setSubmitting(false);
    }
  }

  const saveLabel = submitting ? "Saving…" : product ? "Save changes" : "Add product";
  const errorBox = serverError && <p role="alert" className="rounded-control border border-danger-200 bg-danger-50 px-3 py-2 text-sm font-medium text-danger-600">{serverError}</p>;

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <section aria-label="Product" className={CARD}>
            <Input label="Product name" required autoFocus={!product} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} error={shown("name")} />
            <Input label="SKU" hint="Optional code used to find the product" value={sku} maxLength={64} onChange={(e) => setSku(e.target.value)} />
            <Textarea label="Description" value={description} rows={4} onChange={(e) => setDescription(e.target.value)} />
          </section>

          <section aria-label="Price" className={CARD}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Price" required leading="₹" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" error={shown("price")} />
              <Input label="Offer price" leading="₹" inputMode="decimal" value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="Optional" error={shown("offerPrice")} />
            </div>
          </section>

          {fields.length > 0 && (
            <section aria-labelledby="product-details" className={CARD}>
              <h2 id="product-details" className="text-sm font-semibold text-navy-900">Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {fields.map((f) => (
                  <DynamicField key={f.id} def={f} value={values[f.field_name]} error={shown(f.field_name)} onChange={(next) => setValues((prev) => ({ ...prev, [f.field_name]: next }))} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[140px]">
          <section aria-label="Price preview" className={cn("relative isolate overflow-clip rounded-card p-5 text-white shadow-lg", RECORD_BAND)}>
            <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-brand-600/25 blur-3xl" />
            <p className="break-words text-base font-semibold">{name.trim() || "Product name"}</p>
            <p className="mt-4 text-sm text-white/65">The customer pays</p>
            <p className="mt-0.5 break-words text-4xl font-semibold tabular-nums tracking-[-0.02em]" aria-live="polite">{formatRupees(view.pays)}</p>
            <p className="mt-1 min-h-5 text-sm text-white/65">
              {view.hasOffer && <><s>{formatRupees(view.list)}</s>, <span className="text-brand-300">{formatRupees(view.saving)} off ({view.percent}%)</span></>}
            </p>
            <div className="mt-4 hidden space-y-2 lg:block">
              {errorBox}
              <Button type="submit" variant="primary" className="w-full" loading={submitting}>{saveLabel}</Button>
              <Button type="button" variant="ghost" className="w-full text-white/75 hover:bg-white/10 hover:text-white" disabled={submitting} onClick={() => router.push(back)}>Cancel</Button>
            </div>
          </section>
          <section aria-label="Availability" className={CARD}>
            <Switch label="Active" description="Active products can be added to contacts and quotes." checked={isActive} onCheckedChange={setIsActive} />
          </section>
        </aside>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-4 space-y-2 border-t border-navy-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-7 sm:px-7 lg:hidden">
        {errorBox}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" disabled={submitting} onClick={() => router.push(back)}>Cancel</Button>
          <Button type="submit" variant="primary" loading={submitting}>{saveLabel}</Button>
        </div>
      </div>
    </form>
  );
}

function DynamicField({ def, value, error, onChange }: { def: ProductFieldDefinition; value: string | boolean | undefined; error?: string; onChange: (next: string | boolean) => void }) {
  if (def.field_type === "boolean") {
    return <Checkbox label={def.field_label} checked={value === true} onCheckedChange={onChange} />;
  }
  if (def.field_type === "dropdown") {
    return (
      <div>
        <SelectField
          label={def.is_required ? `${def.field_label} *` : def.field_label}
          value={typeof value === "string" ? value : ""}
          onChange={onChange}
          placeholder="Select…"
          options={[{ value: "", label: "Select…" }, ...(def.options ?? []).map((opt) => ({ value: opt, label: opt }))]}
        />
        {error && <p role="alert" className="mt-1 text-xs font-medium text-danger-600">{error}</p>}
      </div>
    );
  }
  return (
    <Input label={def.field_label} required={def.is_required} type="text" inputMode={def.field_type === "number" ? "decimal" : undefined} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value)} error={error} />
  );
}
