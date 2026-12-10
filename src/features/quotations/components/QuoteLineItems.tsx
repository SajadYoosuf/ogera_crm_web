"use client";

/**
 * QuoteLineItems — editable line-item table for the quotation form,
 * or read-only when readOnly=true.
 *
 * Each row: Product name (with live search when token is provided), Qty,
 * Unit Price, Discount, Line Total.
 * Line total is recalculated live as (qty × unit_price) − discount.
 */

import { UiIcon } from "@/components/ui";
import type { Dispatch, SetStateAction } from "react";
import { formatRupees } from "@/lib/shared/format";
import type { ProductListItem } from "@/features/products/api/products";
import ProductCombobox from "@/features/products/components/ProductCombobox";
import type { QuotationItemCreate } from "../types";

type LineItem = QuotationItemCreate & { _key: string };

export type { LineItem };

function calcLineTotal(item: QuotationItemCreate): number {
  const qty = parseFloat(item.quantity) || 0;
  const up = parseFloat(item.unit_price) || 0;
  const disc = parseFloat(item.discount) || 0;
  return Math.max(0, qty * up - disc);
}

function calcTotals(items: QuotationItemCreate[]) {
  let subtotal = 0;
  let discountTotal = 0;
  for (const item of items) {
    const qty = parseFloat(item.quantity) || 0;
    const up = parseFloat(item.unit_price) || 0;
    const disc = parseFloat(item.discount) || 0;
    subtotal += qty * up;
    discountTotal += disc;
  }
  return { subtotal, discountTotal, total: subtotal - discountTotal };
}

const CELL = "px-3 py-2 text-sm text-navy-900";
const INPUT =
  "h-11 w-full rounded-control border border-navy-200 bg-white px-2.5 text-base text-navy-900 shadow-xs outline-none hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20 sm:h-9 sm:text-sm disabled:bg-navy-50 disabled:text-navy-500";

// ── Product picker (dropdown that lists the catalogue, filters as you type) ──

type ProductSearchProps = {
  token: string;
  value: string;
  onChange: (v: string) => void;
  onSelect: (product: ProductListItem) => void;
};

function ProductSearchInput({ token, value, onChange, onSelect }: ProductSearchProps) {
  return <ProductCombobox token={token} value={value} onValueChange={onChange} onPick={onSelect} placeholder="Choose a product or type a name" aria-label="Product" />;
}

// ── Read-only / editable types ────────────────────────────────────────────────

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

export function QuoteLineItems(props: Props) {
  if (props.readOnly) {
    const { subtotal, discountTotal, total } = calcTotals(
      props.items.map((i) => ({
        product_name: i.product_name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        discount: i.discount,
      })),
    );
    return (
      <div className="overflow-x-auto rounded-card border border-navy-200/70 bg-white shadow-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-navy-100 bg-navy-50/70 text-[13px] font-medium text-navy-500">
              <th className="px-3 py-2 text-left">Product</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit price</th>
              <th className="px-3 py-2 text-right">Discount</th>
              <th className="px-3 py-2 text-right">Line total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {props.items.map((item) => (
              <tr key={item.id} className="bg-white">
                <td className={`${CELL} font-medium`}>{item.product_name}</td>
                <td className={`${CELL} text-right`}>{item.quantity}</td>
                <td className={`${CELL} text-right`}>{formatRupees(item.unit_price)}</td>
                <td className={`${CELL} text-right text-danger-600`}>
                  {parseFloat(item.discount) > 0 ? `−${formatRupees(item.discount)}` : "—"}
                </td>
                <td className={`${CELL} text-right font-medium`}>{formatRupees(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-navy-200 bg-navy-50">
            <tr>
              <td colSpan={3} />
              <td className="px-3 py-2 text-right text-xs font-medium text-navy-700">Subtotal</td>
              <td className="px-3 py-2 text-right text-sm font-medium text-navy-900">{formatRupees(subtotal.toFixed(2))}</td>
            </tr>
            {discountTotal > 0 && (
              <tr>
                <td colSpan={3} />
                <td className="px-3 py-2 text-right text-xs font-medium text-danger-600">Discount</td>
                <td className="px-3 py-2 text-right text-sm font-medium text-danger-600">−{formatRupees(discountTotal.toFixed(2))}</td>
              </tr>
            )}
            <tr className="border-t border-navy-200">
              <td colSpan={3} />
              <td className="px-3 py-2 text-right text-xs font-bold text-brand-700">Total</td>
              <td className="px-3 py-2 text-right text-base font-bold text-brand-700">{formatRupees(total.toFixed(2))}</td>
            </tr>
          </tfoot>
        </table>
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
      prev.map((l) =>
        l._key === key
          ? { ...l, product_id: product.id, product_name: product.name, unit_price: String(price) }
          : l,
      ),
    );
  };

  const { subtotal, discountTotal, total } = calcTotals(lines);

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-card border border-navy-200/70 bg-white shadow-card">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="border-b border-navy-100 bg-navy-50/70 text-[13px] font-medium text-navy-500">
              <th className="px-3 py-2 text-left">Product</th>
              <th className="w-20 px-3 py-2 text-right">Qty</th>
              <th className="w-36 px-3 py-2 text-right">Unit price</th>
              <th className="w-32 px-3 py-2 text-right">Discount</th>
              <th className="w-32 px-3 py-2 text-right">Line total</th>
              <th className="w-14 px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-100">
            {lines.map((line) => {
              const lineTotal = calcLineTotal(line);
              return (
                <tr key={line._key} className="bg-white">
                  <td className="px-3 py-2">
                    {token ? (
                      <ProductSearchInput
                        token={token}
                        value={line.product_name}
                        onChange={(v) => {
                          // Clear product_id when user edits the name manually
                          setLines((prev) =>
                            prev.map((l) =>
                              l._key === line._key ? { ...l, product_name: v, product_id: null } : l,
                            ),
                          );
                        }}
                        onSelect={(p) => selectProduct(line._key, p)}
                      />
                    ) : (
                      <input
                        type="text"
                        className={INPUT}
                        placeholder="Product name"
                        value={line.product_name}
                        onChange={(e) => patch(line._key, "product_name", e.target.value)}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      className={`${INPUT} text-right`}
                      value={line.quantity}
                      onChange={(e) => patch(line._key, "quantity", e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={`${INPUT} text-right`}
                      value={line.unit_price}
                      onChange={(e) => patch(line._key, "unit_price", e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={`${INPUT} text-right`}
                      value={line.discount}
                      onChange={(e) => patch(line._key, "discount", e.target.value)}
                    />
                  </td>
                  <td className="px-3 py-2 text-right text-sm font-medium text-navy-900">
                    {formatRupees(lineTotal.toFixed(2))}
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => remove(line._key)}
                      className="inline-flex size-9 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-danger-50 hover:text-danger-600 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-danger-600/30 sm:size-8"
                      aria-label="Remove item"
                      title="Remove item"
                    >
                      <UiIcon name="trash" className="size-[18px]" />
                    </button>
                  </td>
                </tr>
              );
            })}
            {lines.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-sm text-navy-500">
                  No items yet. Add a row below.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t border-navy-200 bg-navy-50">
            <tr>
              <td colSpan={4} className="px-3 py-2 text-right text-xs font-medium text-navy-700">Subtotal</td>
              <td className="px-3 py-2 text-right text-sm font-medium text-navy-900" colSpan={2}>{formatRupees(subtotal.toFixed(2))}</td>
            </tr>
            {discountTotal > 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-2 text-right text-xs font-medium text-danger-600">Discount</td>
                <td className="px-3 py-2 text-right text-sm font-medium text-danger-600" colSpan={2}>−{formatRupees(discountTotal.toFixed(2))}</td>
              </tr>
            )}
            <tr className="border-t border-navy-200">
              <td colSpan={4} className="px-3 py-2 text-right text-xs font-bold text-brand-700">Total</td>
              <td className="px-3 py-2 text-right text-base font-bold text-brand-700" colSpan={2}>{formatRupees(total.toFixed(2))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <button
        type="button"
        onClick={() => setLines((prev) => [...prev, newLine()])}
        className="inline-flex h-9 items-center gap-1.5 rounded-control border border-dashed border-brand-300 bg-white px-3 text-sm font-medium text-brand-700 hover:bg-brand-50 transition-colors"
      >
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Add row
      </button>
    </div>
  );
}
