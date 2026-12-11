"use client";

/**
 * QuoteLineItems — the products on a quote, editable in the quotation form or read-only on the detail page.
 *
 * Each line: product (with live catalogue search when `token` is given), quantity, unit price,
 * discount and the line total, recalculated as (quantity × unit price) − discount.
 *
 * Layout: a compact grid from md up; on phones every line is its own card with labelled fields,
 * so nothing scrolls sideways. A totals panel sits under the lines.
 */

import type { Dispatch, ReactNode, SetStateAction } from "react";
import { CONTROL_BASE, UiIcon, cn } from "@/components/ui";
import { formatRupees } from "@/lib/shared/format";
import type { ProductListItem } from "@/features/products/api/products";
import ProductCombobox from "@/features/products/components/ProductCombobox";
import type { QuotationItemCreate } from "../types";

type LineItem = QuotationItemCreate & { _key: string };

export type { LineItem };

const num = (value: string | null | undefined) => parseFloat(value ?? "") || 0;

function calcLineTotal(item: QuotationItemCreate): number {
  return Math.max(0, num(item.quantity) * num(item.unit_price) - num(item.discount));
}

function calcTotals(items: QuotationItemCreate[]) {
  let subtotal = 0;
  let discountTotal = 0;
  for (const item of items) {
    subtotal += num(item.quantity) * num(item.unit_price);
    discountTotal += num(item.discount);
  }
  return { subtotal, discountTotal, total: subtotal - discountTotal };
}

const money = (value: number) => formatRupees(value.toFixed(2));

/** Desktop column templates, shared by the header and every row so they line up. */
const GRID = "md:grid md:grid-cols-[1.75rem_minmax(0,1fr)_5.5rem_8.5rem_7.5rem_7.5rem_2.5rem] md:items-center md:gap-3";
const GRID_READ = "md:grid md:grid-cols-[1.75rem_minmax(0,1fr)_5.5rem_8.5rem_7.5rem_7.5rem] md:items-center md:gap-3";
const FIELD = cn(CONTROL_BASE, "h-11 w-full px-3 text-right tabular-nums sm:h-9");
const MOBILE_LABEL = "mb-1 block text-xs font-medium text-navy-500 md:sr-only";

// ── Small pieces ──────────────────────────────────────────────────────────────

function MoneyInput({ label, value, onChange, id }: { label: string; value: string; onChange: (v: string) => void; id: string }) {
  return (
    <div>
      <label htmlFor={id} className={MOBILE_LABEL}>{label}</label>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex w-8 items-center justify-center text-sm text-navy-400">₹</span>
        <input id={id} type="number" inputMode="decimal" min="0" step="0.01" className={cn(FIELD, "pl-7")} value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} />
      </div>
    </div>
  );
}

function TotalsPanel({ count, subtotal, discountTotal, total, children }: { count: number; subtotal: number; discountTotal: number; total: number; children?: ReactNode }) {
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>{children}</div>
      <dl className="w-full space-y-1.5 rounded-card border border-navy-100 bg-navy-50/60 p-4 text-sm sm:w-72">
        <div className="flex justify-between gap-4 text-navy-600">
          <dt>Subtotal <span className="text-navy-400">({count} {count === 1 ? "item" : "items"})</span></dt>
          <dd className="tabular-nums text-navy-900">{money(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-navy-600">
          <dt>Discount</dt>
          <dd className={cn("tabular-nums", discountTotal > 0 ? "text-danger-600" : "text-navy-400")}>{discountTotal > 0 ? `−${money(discountTotal)}` : money(0)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-navy-200 pt-2">
          <dt className="font-medium text-navy-900">Total</dt>
          <dd className="text-lg font-semibold tabular-nums text-brand-700">{money(total)}</dd>
        </div>
      </dl>
    </div>
  );
}

// ── Props ─────────────────────────────────────────────────────────────────────

type ReadOnlyItem = {
  id: number;
  product_name: string;
  quantity: string;
  unit_price: string;
  discount: string;
  line_total: string;
};

type Props =
  | {
      readOnly: true;
      items: ReadOnlyItem[];
      lines?: never;
      setLines?: never;
      token?: never;
    }
  | {
      readOnly?: false;
      items?: never;
      lines: LineItem[];
      setLines: Dispatch<SetStateAction<LineItem[]>>;
      /** Pass to enable live product search in the name column. */
      token?: string;
    };

function newLine(): LineItem {
  return { _key: crypto.randomUUID(), product_id: null, product_name: "", quantity: "1", unit_price: "0", discount: "0" };
}

function HeaderRow({ editable }: { editable: boolean }) {
  return (
    <div className={cn("hidden border-b border-navy-100 bg-navy-50/70 px-4 py-2.5 text-[13px] font-medium text-navy-500", editable ? GRID : GRID_READ)} aria-hidden="true">
      <span>#</span>
      <span>Product</span>
      <span className="text-right">Qty</span>
      <span className="text-right">Unit price</span>
      <span className="text-right">Discount</span>
      <span className="text-right">Line total</span>
      {editable && <span />}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function QuoteLineItems(props: Props) {
  if (props.readOnly) {
    const totals = calcTotals(props.items);
    return (
      <div className="space-y-4">
        <div className="overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
          <HeaderRow editable={false} />
          <ol className="m-0 list-none divide-y divide-navy-100 p-0">
            {props.items.map((item, index) => {
              const discount = num(item.discount);
              return (
                <li key={item.id} className={cn("px-4 py-3", GRID_READ)}>
                  <span className="hidden text-xs tabular-nums text-navy-400 md:block">{index + 1}</span>
                  <div className="flex items-start justify-between gap-3 md:block">
                    <span className="min-w-0 font-medium text-navy-900">{item.product_name}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-navy-900 md:hidden">{formatRupees(item.line_total)}</span>
                  </div>
                  {/* Phones: one line of detail under the name. */}
                  <p className="mt-0.5 text-xs tabular-nums text-navy-500 md:hidden">
                    {item.quantity} × {formatRupees(item.unit_price)}{discount > 0 ? ` · −${formatRupees(item.discount)} off` : ""}
                  </p>
                  <span className="hidden text-right text-sm tabular-nums md:block">{item.quantity}</span>
                  <span className="hidden text-right text-sm tabular-nums md:block">{formatRupees(item.unit_price)}</span>
                  <span className={cn("hidden text-right text-sm tabular-nums md:block", discount > 0 ? "text-danger-600" : "text-navy-300")}>{discount > 0 ? `−${formatRupees(item.discount)}` : "—"}</span>
                  <span className="hidden text-right text-sm font-medium tabular-nums text-navy-900 md:block">{formatRupees(item.line_total)}</span>
                </li>
              );
            })}
          </ol>
        </div>
        <TotalsPanel count={props.items.length} {...totals} />
      </div>
    );
  }

  const { lines, setLines, token } = props;

  const patch = (key: string, field: keyof QuotationItemCreate, value: string) => {
    setLines((prev) => prev.map((l) => (l._key === key ? { ...l, [field]: value } : l)));
  };

  const remove = (key: string) => {
    setLines((prev) => prev.filter((l) => l._key !== key));
  };

  const selectProduct = (key: string, product: ProductListItem) => {
    const price = product.offer_price ?? product.price;
    setLines((prev) =>
      prev.map((l) => (l._key === key ? { ...l, product_id: product.id, product_name: product.name, unit_price: String(price) } : l)),
    );
  };

  const addLine = () => setLines((prev) => [...prev, newLine()]);
  const totals = calcTotals(lines);

  const addButton = (
    <button
      type="button"
      onClick={addLine}
      className="tap inline-flex h-10 items-center gap-1.5 rounded-control border border-dashed border-brand-300 bg-white px-3.5 text-sm font-medium text-brand-700 transition-colors hover:border-brand-600 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 sm:h-9"
    >
      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
      Add product
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="overflow-visible rounded-card border border-navy-200/70 bg-white shadow-card">
        {lines.length > 0 && <HeaderRow editable />}
        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-navy-50 text-navy-400">
              <UiIcon name="inbox" className="size-5" />
            </span>
            <p className="text-sm text-navy-500">No products on this quote yet.</p>
            {addButton}
          </div>
        ) : (
          <ol className="m-0 list-none divide-y divide-navy-100 p-0">
            {lines.map((line, index) => {
              const id = `line-${line._key}`;
              const missingName = !line.product_name.trim();
              return (
                <li key={line._key} className={cn("relative space-y-3 px-4 py-4 md:space-y-0 md:py-3", GRID)}>
                  <span className="hidden text-xs tabular-nums text-navy-400 md:block">{index + 1}</span>

                  {/* Product */}
                  <div className="pr-10 md:pr-0">
                    <span className={MOBILE_LABEL}>Product {index + 1}</span>
                    {token ? (
                      <ProductCombobox
                        token={token}
                        value={line.product_name}
                        onValueChange={(v) =>
                          // Typing a different name clears the catalogue link. The combobox also reports the picked
                          // product's name right after onPick; that matches, so the link is kept.
                          setLines((prev) => prev.map((l) => (l._key === line._key ? { ...l, product_name: v, product_id: v === l.product_name ? l.product_id : null } : l)))
                        }
                        onPick={(p) => selectProduct(line._key, p)}
                        placeholder="Choose a product or type a name"
                        aria-label={`Product ${index + 1}`}
                      />
                    ) : (
                      <input
                        type="text"
                        aria-label={`Product ${index + 1}`}
                        className={cn(CONTROL_BASE, "h-11 w-full px-3 sm:h-9")}
                        placeholder="Product name"
                        value={line.product_name}
                        onChange={(e) => patch(line._key, "product_name", e.target.value)}
                      />
                    )}
                    {line.product_id == null && !missingName && (
                      <p className="mt-1 text-xs text-navy-400">Not in the catalogue. Saved as typed.</p>
                    )}
                  </div>

                  {/* Qty, price, discount: three across on phones, their own columns from md up. */}
                  <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.1fr)_minmax(0,1fr)] gap-2 md:contents">
                    <div>
                      <label htmlFor={`${id}-qty`} className={MOBILE_LABEL}>Qty</label>
                      <input id={`${id}-qty`} type="number" inputMode="decimal" min="0.01" step="0.01" className={FIELD} value={line.quantity} onChange={(e) => patch(line._key, "quantity", e.target.value)} onFocus={(e) => e.target.select()} />
                    </div>
                    <MoneyInput id={`${id}-price`} label="Unit price" value={line.unit_price} onChange={(v) => patch(line._key, "unit_price", v)} />
                    <MoneyInput id={`${id}-discount`} label="Discount" value={line.discount} onChange={(v) => patch(line._key, "discount", v)} />
                  </div>

                  {/* Line total */}
                  <div className="flex items-center justify-between rounded-control bg-navy-50/70 px-3 py-2 md:block md:bg-transparent md:p-0 md:text-right">
                    <span className="text-xs font-medium text-navy-500 md:sr-only">Line total</span>
                    <span className="text-sm font-semibold tabular-nums text-navy-900">{money(calcLineTotal(line))}</span>
                  </div>

                  {/* Remove: top-right of the card on phones, last column from md up. */}
                  <div className="absolute right-3 top-3 md:static md:text-center">
                    <button
                      type="button"
                      onClick={() => remove(line._key)}
                      className="inline-flex size-10 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-danger-50 hover:text-danger-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-danger-600/30 md:size-8"
                      aria-label={`Remove ${line.product_name.trim() || `product ${index + 1}`}`}
                      title="Remove"
                    >
                      <UiIcon name="trash" className="size-[18px]" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <TotalsPanel count={lines.length} {...totals}>
        {lines.length > 0 && addButton}
      </TotalsPanel>
    </div>
  );
}
