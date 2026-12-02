"use client";

/**
 * QuoteLineItems — editable line-item table for the quotation form,
 * or read-only when readOnly=true.
 *
 * Each row: Product name (with live search when token is provided), Qty,
 * Unit Price, Discount, Line Total.
 * Line total is recalculated live as (qty × unit_price) − discount.
 */

import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react";
import { formatRupees } from "@/lib/shared/format";
import { listProducts, type ProductListItem } from "@/features/products/api/products";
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

const CELL = "px-3 py-2 text-sm text-[#1A1C21]";
const INPUT =
  "w-full rounded-md border border-[#E5E7EA] bg-white px-2 py-1.5 text-sm text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 disabled:bg-[#F9FAFB] disabled:text-[#6B7080]";

// ── Product search input ──────────────────────────────────────────────────────

type ProductSearchProps = {
  token: string;
  value: string;
  onChange: (v: string) => void;
  onSelect: (product: ProductListItem) => void;
};

function ProductSearchInput({ token, value, onChange, onSelect }: ProductSearchProps) {
  const [results, setResults] = useState<ProductListItem[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleChange(v: string) {
    onChange(v);
    if (timer.current) clearTimeout(timer.current);
    if (!v.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(() => {
      listProducts(token, { q: v.trim(), active: true, limit: 10 })
        .then((r) => {
          setResults(r.items);
          setOpen(r.items.length > 0);
        })
        .catch(() => setOpen(false));
    }, 300);
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        className={INPUT}
        placeholder="Search or type product name…"
        value={value}
        autoComplete="off"
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
      />
      {open && (
        <ul className="absolute left-0 top-full z-50 mt-0.5 min-w-[220px] max-h-56 overflow-y-auto rounded-lg border border-[#E5E7EA] bg-white shadow-lg">
          {results.map((p) => {
            const displayPrice = p.offer_price ?? p.price;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full flex-col px-3 py-2 text-left hover:bg-[#F4FBF7] transition-colors"
                  onMouseDown={(e) => {
                    e.preventDefault(); // keep focus on input before we close
                    onSelect(p);
                    setOpen(false);
                  }}
                >
                  <span className="text-sm font-medium text-[#1A1C21]">{p.name}</span>
                  <span className="text-xs text-[#6B7080]">
                    {p.sku ? `${p.sku} · ` : ""}
                    {formatRupees(displayPrice)}
                    {p.offer_price ? (
                      <span className="ml-1 text-[#B42323] line-through">{formatRupees(p.price)}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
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
      <div className="overflow-x-auto rounded-xl border border-[#E5E7EA]">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-[#F7F7F9] text-xs font-semibold text-[#3A3E4A]">
              <th className="px-3 py-2 text-left">Product</th>
              <th className="px-3 py-2 text-right">Qty</th>
              <th className="px-3 py-2 text-right">Unit price</th>
              <th className="px-3 py-2 text-right">Discount</th>
              <th className="px-3 py-2 text-right">Line total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F4]">
            {props.items.map((item) => (
              <tr key={item.id} className="bg-white">
                <td className={`${CELL} font-medium`}>{item.product_name}</td>
                <td className={`${CELL} text-right`}>{item.quantity}</td>
                <td className={`${CELL} text-right`}>{formatRupees(item.unit_price)}</td>
                <td className={`${CELL} text-right text-[#B42323]`}>
                  {parseFloat(item.discount) > 0 ? `−${formatRupees(item.discount)}` : "—"}
                </td>
                <td className={`${CELL} text-right font-semibold`}>{formatRupees(item.line_total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-[#E5E7EA] bg-[#F7F7F9]">
            <tr>
              <td colSpan={3} />
              <td className="px-3 py-2 text-right text-xs font-medium text-[#3A3E4A]">Subtotal</td>
              <td className="px-3 py-2 text-right text-sm font-semibold text-[#1A1C21]">{formatRupees(subtotal.toFixed(2))}</td>
            </tr>
            {discountTotal > 0 && (
              <tr>
                <td colSpan={3} />
                <td className="px-3 py-2 text-right text-xs font-medium text-[#B42323]">Discount</td>
                <td className="px-3 py-2 text-right text-sm font-semibold text-[#B42323]">−{formatRupees(discountTotal.toFixed(2))}</td>
              </tr>
            )}
            <tr className="border-t border-[#E5E7EA]">
              <td colSpan={3} />
              <td className="px-3 py-2 text-right text-xs font-bold text-[#0E4D3A]">Total</td>
              <td className="px-3 py-2 text-right text-base font-bold text-[#0E4D3A]">{formatRupees(total.toFixed(2))}</td>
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
      <div className="overflow-x-auto rounded-xl border border-[#E5E7EA]">
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="bg-[#F7F7F9] text-xs font-semibold text-[#3A3E4A]">
              <th className="px-3 py-2 text-left">Product</th>
              <th className="w-20 px-3 py-2 text-right">Qty</th>
              <th className="w-28 px-3 py-2 text-right">Unit price</th>
              <th className="w-28 px-3 py-2 text-right">Discount</th>
              <th className="w-28 px-3 py-2 text-right">Line total</th>
              <th className="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F0F4]">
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
                  <td className="px-3 py-2 text-right text-sm font-semibold text-[#1A1C21]">
                    {formatRupees(lineTotal.toFixed(2))}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => remove(line._key)}
                      className="inline-flex size-7 items-center justify-center rounded-md text-[#6B7080] hover:bg-[#FDECEC] hover:text-[#B42323] transition-colors"
                      aria-label="Remove row"
                    >
                      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </td>
                </tr>
              );
            })}
            {lines.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-sm text-[#6B7080]">
                  No items yet. Add a row below.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t border-[#E5E7EA] bg-[#F7F7F9]">
            <tr>
              <td colSpan={4} className="px-3 py-2 text-right text-xs font-medium text-[#3A3E4A]">Subtotal</td>
              <td className="px-3 py-2 text-right text-sm font-semibold text-[#1A1C21]" colSpan={2}>{formatRupees(subtotal.toFixed(2))}</td>
            </tr>
            {discountTotal > 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-2 text-right text-xs font-medium text-[#B42323]">Discount</td>
                <td className="px-3 py-2 text-right text-sm font-semibold text-[#B42323]" colSpan={2}>−{formatRupees(discountTotal.toFixed(2))}</td>
              </tr>
            )}
            <tr className="border-t border-[#E5E7EA]">
              <td colSpan={4} className="px-3 py-2 text-right text-xs font-bold text-[#0E4D3A]">Total</td>
              <td className="px-3 py-2 text-right text-base font-bold text-[#0E4D3A]" colSpan={2}>{formatRupees(total.toFixed(2))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <button
        type="button"
        onClick={() => setLines((prev) => [...prev, newLine()])}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-[#9ED8B8] bg-white px-3 text-sm font-medium text-[#0E4D3A] hover:bg-[#F4FBF7] transition-colors"
      >
        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Add row
      </button>
    </div>
  );
}
