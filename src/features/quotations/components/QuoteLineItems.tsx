"use client";

/**
 * QuoteLineItems — the products on a quote draft.
 *
 * One search box adds lines: pick a catalogue product (picking it again adds one more) or type
 * something that is not in the catalogue. Each line then edits in place: quantity, unit price,
 * discount, with the line total as (quantity × unit price) − discount.
 * From md up the lines read as a table; on phones each line is its own block.
 */

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { CONTROL_BASE, UiIcon, cn, toast } from "@/components/ui";
import { formatRupees } from "@/lib/shared/format";
import type { ProductListItem } from "@/features/products/api/products";
import ProductCombobox from "@/features/products/components/ProductCombobox";
import type { QuotationItemCreate } from "../types";

export type LineItem = QuotationItemCreate & { _key: string };

const num = (value: string | null | undefined) => parseFloat(value ?? "") || 0;
export const money = (value: number) => formatRupees(value.toFixed(2));

export const lineTotal = (l: QuotationItemCreate) => Math.max(0, num(l.quantity) * num(l.unit_price) - num(l.discount));

export function quoteTotals(lines: QuotationItemCreate[]) {
  let subtotal = 0;
  let discount = 0;
  for (const l of lines) {
    subtotal += num(l.quantity) * num(l.unit_price);
    discount += num(l.discount);
  }
  return { subtotal, discount, total: subtotal - discount };
}

/** What is wrong with a line, in the order the server would reject it. */
export function lineProblem(l: QuotationItemCreate): string | null {
  if (!l.product_name.trim()) return "Give this line a product name.";
  if (!(num(l.quantity) > 0)) return "Quantity must be more than zero.";
  if (num(l.unit_price) < 0 || num(l.discount) < 0) return "Price and discount cannot be negative.";
  if (num(l.discount) > num(l.quantity) * num(l.unit_price)) return "The discount is more than the line amount.";
  return null;
}

const newLine = (patch: Partial<LineItem>): LineItem => ({
  _key: crypto.randomUUID(), product_id: null, product_name: "", quantity: "1", unit_price: "0", discount: "0", ...patch,
});

const COLS = "md:grid md:grid-cols-[minmax(0,1fr)_8.25rem_8rem_7rem_7rem_2.25rem] md:items-center md:gap-3";
const FIELD = cn(CONTROL_BASE, "h-11 w-full px-3 text-right tabular-nums sm:h-9");
const LABEL = "mb-1 block text-xs font-medium text-navy-500 md:sr-only";
const STEP =
  "grid w-10 shrink-0 place-items-center text-lg leading-none text-navy-600 hover:bg-navy-50 disabled:text-navy-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/40 sm:w-8";

function Money({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 flex w-7 items-center justify-center text-sm text-navy-400">₹</span>
        <input id={id} type="number" inputMode="decimal" min="0" step="0.01" className={cn(FIELD, "pl-7")} value={value} onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()} />
      </div>
    </div>
  );
}

type Props = {
  lines: LineItem[];
  setLines: Dispatch<SetStateAction<LineItem[]>>;
  token: string | null;
  /** After a failed save: also point out empty or zero fields, not just a too-big discount. */
  showProblems?: boolean;
};

export function QuoteLineItems({ lines, setLines, token, showProblems = false }: Props) {
  /** The line that was just added to, lit briefly so the change is seen. */
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  function light(key: string) {
    setFlash(key);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 1200);
  }

  const patch = (key: string, change: Partial<LineItem>) => setLines((prev) => prev.map((l) => (l._key === key ? { ...l, ...change } : l)));

  function addProduct(product: ProductListItem) {
    const found = lines.find((l) => l.product_id === product.id);
    if (found) {
      patch(found._key, { quantity: String(num(found.quantity) + 1) });
      light(found._key);
      return;
    }
    const line = newLine({ product_id: product.id, product_name: product.name, unit_price: String(Number(product.offer_price ?? product.price)) });
    setLines((prev) => [...prev, line]);
    light(line._key);
  }

  function addCustom(name: string) {
    const line = newLine({ product_name: name.slice(0, 120) });
    setLines((prev) => [...prev, line]);
    light(line._key);
  }

  function remove(line: LineItem, index: number) {
    setLines((prev) => prev.filter((l) => l._key !== line._key));
    toast(`Removed ${line.product_name.trim() || "the line"}.`, {
      action: {
        label: "Undo",
        onClick: () => setLines((prev) => (prev.some((l) => l._key === line._key) ? prev : [...prev.slice(0, index), line, ...prev.slice(index)])),
      },
    });
  }

  return (
    <div>
      <div className="px-4 pb-4 sm:px-5">
        <ProductCombobox token={token} onPick={addProduct} onCustom={addCustom} placeholder="Add a product: search by name or SKU" aria-label="Add a product" />
      </div>

      {lines.length === 0 ? (
        <div className="border-t border-navy-100 px-5 py-12 text-center">
          <p className="text-sm font-medium text-navy-900">Nothing on this quote yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-navy-500">Pick a product in the box above. For something that is not in the catalogue, type its name and choose “Use as a custom item”.</p>
        </div>
      ) : (
        <>
          <div aria-hidden="true" className={cn("hidden border-y border-navy-100 bg-navy-50/70 px-5 py-2 text-[13px] font-medium text-navy-500", COLS)}>
            <span>Product</span>
            <span className="text-center">Quantity</span>
            <span className="text-right">Unit price</span>
            <span className="text-right">Discount</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          <ol className="m-0 list-none divide-y divide-navy-100 border-t border-navy-100 p-0 md:border-t-0">
            {lines.map((line, index) => {
              const id = `line-${line._key}`;
              const label = line.product_name.trim() || `line ${index + 1}`;
              const problem = lineProblem(line);
              const shown = problem && (showProblems || num(line.discount) > num(line.quantity) * num(line.unit_price)) ? problem : null;
              const qty = num(line.quantity);
              return (
                <li key={line._key} className={cn("relative px-4 py-4 transition-colors duration-500 sm:px-5 md:py-3", flash === line._key && "bg-brand-50")}>
                  <div className={cn("space-y-3 md:space-y-0", COLS)}>
                    <div className="min-w-0 pr-11 md:pr-0">
                      {line.product_id == null ? (
                        <>
                          <input type="text" maxLength={120} aria-label={`Name of line ${index + 1}`} className={cn(CONTROL_BASE, "h-11 w-full px-3 sm:h-9")} placeholder="Product name" value={line.product_name} onChange={(e) => patch(line._key, { product_name: e.target.value })} />
                          <p className="mt-1 text-xs text-navy-400">Custom item, not in the catalogue</p>
                        </>
                      ) : (
                        <p className="break-words text-sm font-medium text-navy-900">{line.product_name}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 md:contents">
                      <div>
                        <label htmlFor={`${id}-qty`} className={LABEL}>Quantity</label>
                        <div className="flex h-11 overflow-hidden rounded-control border border-navy-200 bg-white shadow-xs focus-within:border-brand-600 focus-within:ring-[3px] focus-within:ring-brand-600/20 sm:h-9">
                          <button type="button" className={STEP} aria-label={`One less of ${label}`} disabled={qty <= 1} onClick={() => patch(line._key, { quantity: String(Math.max(1, +(qty - 1).toFixed(2))) })}>−</button>
                          <input id={`${id}-qty`} type="number" inputMode="decimal" min="0.01" step="0.01" className="w-full min-w-0 border-x border-navy-100 bg-transparent text-center text-base tabular-nums text-navy-900 outline-none [appearance:textfield] sm:text-sm [&::-webkit-inner-spin-button]:appearance-none" value={line.quantity} onChange={(e) => patch(line._key, { quantity: e.target.value })} onFocus={(e) => e.target.select()} />
                          <button type="button" className={STEP} aria-label={`One more of ${label}`} onClick={() => patch(line._key, { quantity: String(+(qty + 1).toFixed(2)) })}>+</button>
                        </div>
                      </div>
                      <Money id={`${id}-price`} label="Unit price" value={line.unit_price} onChange={(v) => patch(line._key, { unit_price: v })} />
                      <Money id={`${id}-discount`} label="Discount" value={line.discount} onChange={(v) => patch(line._key, { discount: v })} />
                    </div>

                    <p className="flex items-baseline justify-between md:block md:text-right">
                      <span className="text-xs font-medium text-navy-500 md:sr-only">Amount</span>
                      <span className="text-sm font-semibold tabular-nums text-navy-900">{money(lineTotal(line))}</span>
                    </p>

                    <button type="button" onClick={() => remove(line, index)} aria-label={`Remove ${label}`} title="Remove" className="absolute right-3 top-3 inline-flex size-10 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-danger-50 hover:text-danger-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-danger-600/30 md:static md:size-9">
                      <UiIcon name="trash" className="size-[18px]" />
                    </button>
                  </div>
                  {shown && <p role="alert" className="mt-2 text-xs font-medium text-danger-600">{shown}</p>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
