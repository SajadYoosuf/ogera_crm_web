"use client";

/** /dashboard/products/[id] — one product: its price up top, then what it is. Admin and manager can edit or retire it. */

import Link from "next/link";
import { useState } from "react";
import BackLink from "@/components/BackLink";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, ErrorState, Modal, Skeleton, UiIcon, buttonClass, cn, toast } from "@/components/ui";
import { ON_DARK_BUTTON, RECORD_BAND, RecordFacts, RecordPanel } from "@/components/ui/Record";
import { errorText } from "@/components/settings/ui";
import { formatRupees } from "@/lib/shared/format";
import { updateProduct } from "./api/products";
import { pricing } from "./components/PriceTag";
import { fieldValue, useCanManageProducts, useProduct } from "./shared";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export default function ProductDetailView({ id }: { id: number }) {
  const { token, product, fields, error, setProduct, retry } = useProduct(id);
  const canManage = useCanManageProducts();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function setActive(next: boolean) {
    if (!token || !product) return;
    setBusy(true);
    try {
      setProduct(await updateProduct(token, product.id, { is_active: next }));
      toast.success(next ? `"${product.name}" is active again.` : `"${product.name}" is deactivated.`);
      setConfirming(false);
    } catch (caught) {
      toast.error(errorText(caught, "Could not change the product."));
    } finally {
      setBusy(false);
    }
  }

  const price = product ? pricing(product.price, product.offer_price) : null;

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Product</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>
      <BackLink sticky href="/dashboard/products" label="Back to products" />

      <main className="min-w-0 flex-1 px-4 py-4 sm:px-7 sm:py-5">
        {!product || !price ? (
          error ? <ErrorState title="Couldn't open this product" description={error} onRetry={retry} /> : (
            <div className="space-y-4" role="status" aria-label="Loading product"><Skeleton className="h-44 w-full" /><Skeleton className="h-40 w-full" /></div>
          )
        ) : (
          <div className="space-y-4 sm:space-y-5">
            <section aria-label="Product summary" className={cn("relative isolate overflow-clip rounded-card p-4 text-white shadow-lg sm:p-6", RECORD_BAND)}>
              <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-72 rounded-full bg-brand-600/25 blur-3xl" />
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 space-y-2">
                  <p className="text-sm text-white/65">
                    <span className={cn("mr-2 rounded-full px-2.5 py-1 text-xs font-medium", product.is_active ? "bg-brand-300 text-navy-900" : "bg-white/15 text-white")}>{product.is_active ? "Active" : "Inactive"}</span>
                    {product.sku && <>SKU <span className="font-medium tabular-nums text-white/90">{product.sku}</span></>}
                  </p>
                  <h2 className="break-words text-2xl font-semibold tracking-[-0.015em] sm:text-[28px]">{product.name}</h2>
                  {!product.is_active && <p className="text-sm text-white/65">It stays on existing contacts but can’t be added to new ones.</p>}
                </div>
                <div className="flex flex-col gap-4 lg:items-end">
                  <div className="lg:text-right">
                    <p className="text-sm text-white/65">{price.hasOffer ? "Offer price" : "Price"}</p>
                    <p className="text-3xl font-semibold tabular-nums tracking-[-0.02em] sm:text-4xl">{formatRupees(price.pays)}</p>
                    {price.hasOffer && (
                      <p className="mt-1 text-sm text-white/65">
                        <s>{formatRupees(price.list)}</s>, <span className="text-brand-300">{formatRupees(price.saving)} off ({price.percent}%)</span>
                      </p>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <Link href={`/dashboard/products/${product.id}/edit`} className={buttonClass("secondary", "md", ON_DARK_BUTTON)}><UiIcon name="pencil" /> Edit</Link>
                      <Button variant="secondary" className={ON_DARK_BUTTON} loading={busy && !confirming} onClick={() => (product.is_active ? setConfirming(true) : void setActive(true))}>
                        {product.is_active ? "Deactivate" : "Reactivate"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="min-w-0 space-y-4">
                <RecordPanel title="Description">
                  <p className={cn("whitespace-pre-line break-words text-sm", product.description ? "text-navy-800" : "text-navy-400")}>{product.description || "No description yet."}</p>
                </RecordPanel>
                {fields.length > 0 && (
                  <RecordPanel title="Details">
                    <RecordFacts items={fields.map((f) => ({ label: f.field_label, value: fieldValue(f.field_type, product.data[f.field_name]) }))} />
                  </RecordPanel>
                )}
              </div>
              <RecordPanel title="Record">
                <RecordFacts items={[{ label: "Added", value: day(product.created_at) }, { label: "Last changed", value: day(product.updated_at) }]} />
              </RecordPanel>
            </div>
          </div>
        )}
      </main>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        busy={busy}
        size="sm"
        title="Deactivate this product?"
        description="It stays on existing contacts but can’t be added to new ones. You can reactivate it any time."
        footer={
          <>
            <Button disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="danger" loading={busy} onClick={() => void setActive(false)}>Deactivate</Button>
          </>
        }
      >
        <p className="text-sm font-medium text-navy-900">{product?.name}</p>
      </Modal>
    </div>
  );
}
