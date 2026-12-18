/**
 * LineItemsTable — read-only products on a quote or a sale, laid out like the printed document.
 *
 * Desktop: one table. Subtotal, discount and total sit in the table's own footer, so each figure lines up
 * exactly under the Amount column. Phones: every line is a row of "name / qty × rate" with its amount on the
 * right, and the totals follow in the same right-hand column.
 */

import { cn } from "./cn";

export type LineItem = { id: number; product_name: string; quantity: string; unit_price: string; discount: string; line_total: string; sort_order?: number };
/** A row under Total, e.g. Paid or Balance due. */
export type LineItemsExtraRow = { label: string; value: string; tone?: "danger" | "brand" | "muted"; strong?: boolean };

const num = (value: string | null | undefined) => Number(value ?? 0) || 0;

/** ₹2,45,824 — paise only when there are some. */
export function documentMoney(value: string | number | null | undefined) {
  return `₹${num(String(value ?? 0)).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/** 3.00 → 3, 2.50 → 2.5 */
const qty = (value: string) => num(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const TH = "px-3 py-2.5 text-xs font-medium text-navy-500 first:pl-5 last:pr-5";
const TD = "px-3 py-3.5 align-top tabular-nums first:pl-5 last:pr-5";

const EXTRA_TONE = { danger: "text-danger-600", brand: "text-brand-700", muted: "text-navy-600" } as const;

export function LineItemsTable({ items: rawItems, discountTotal, total, extraRows = [], caption = "Products" }: {
  items: LineItem[];
  discountTotal: string;
  total: string;
  extraRows?: LineItemsExtraRow[];
  caption?: string;
}) {
  const items = [...rawItems].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const discount = num(discountTotal);
  // The API's `subtotal` is already after line discounts, so show the amount before discount here:
  // Σ quantity × rate. Then subtotal − discount = total, as the customer reads it.
  const gross = items.reduce((sum, item) => sum + num(item.quantity) * num(item.unit_price), 0);

  if (items.length === 0) {
    return <p className="px-5 py-10 text-center text-sm text-navy-500">No products.</p>;
  }

  return (
    <>
      {/* Desktop and tablet */}
      <table className="hidden w-full text-sm md:table">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          <col className="w-12" />
          <col />
          <col className="w-20" />
          <col className="w-32" />
          <col className="w-28" />
          <col className="w-36" />
        </colgroup>
        <thead className="border-y border-navy-100 bg-navy-50/60">
          <tr>
            <th scope="col" className={cn(TH, "text-left")}>#</th>
            <th scope="col" className={cn(TH, "text-left")}>Product</th>
            <th scope="col" className={cn(TH, "text-right")}>Qty</th>
            <th scope="col" className={cn(TH, "text-right")}>Rate</th>
            <th scope="col" className={cn(TH, "text-right")}>Discount</th>
            <th scope="col" className={cn(TH, "text-right")}>Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-navy-100">
          {items.map((item, index) => <ItemRow key={item.id} item={item} index={index} />)}
        </tbody>
        <tfoot>
          <TotalRow label={`Subtotal (${items.length} ${items.length === 1 ? "item" : "items"})`} value={documentMoney(gross)} first />
          {discount > 0 && <TotalRow label="Discount" value={`−${documentMoney(discount)}`} valueClassName="text-danger-600" />}
          <tr>
            <th scope="row" colSpan={5} className={cn("pl-5 pr-3 pt-[18px] text-right align-top text-sm font-semibold text-navy-900", extraRows.length ? "pb-2" : "pb-5")}>Total</th>
            <td className={cn("pl-3 pr-5 pt-2", extraRows.length ? "pb-2" : "pb-5")}>
              <div className="border-t-2 border-navy-900 pt-2.5 text-right text-lg font-semibold tabular-nums text-navy-900">{documentMoney(total)}</div>
            </td>
          </tr>
          {extraRows.map((row) => (
            <tr key={row.label}>
              <th scope="row" colSpan={5} className={cn("pb-1.5 pl-5 pr-3 text-right text-sm", row.strong ? "font-semibold text-navy-900" : "font-normal text-navy-500")}>{row.label}</th>
              <td className={cn("pb-1.5 pl-3 pr-5 text-right tabular-nums", row.strong && "text-base font-semibold", EXTRA_TONE[row.tone ?? "muted"])}>{row.value}</td>
            </tr>
          ))}
          {extraRows.length > 0 && <tr aria-hidden="true"><td colSpan={6} className="h-3" /></tr>}
        </tfoot>
      </table>

      {/* Phones */}
      <div className="md:hidden">
        <ul className="divide-y divide-navy-100 border-y border-navy-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-medium text-navy-900">{item.product_name}</p>
                <p className="mt-0.5 text-xs tabular-nums text-navy-500">
                  {qty(item.quantity)} × {documentMoney(item.unit_price)}
                  {num(item.discount) > 0 && <span className="text-danger-600"> − {documentMoney(item.discount)}</span>}
                </p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums text-navy-900">{documentMoney(item.line_total)}</p>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 px-4 pb-4 pt-3 text-sm tabular-nums">
          <div className="flex justify-between gap-3 text-navy-600"><dt>Subtotal</dt><dd>{documentMoney(gross)}</dd></div>
          {discount > 0 && <div className="flex justify-between gap-3 text-navy-600"><dt>Discount</dt><dd className="text-danger-600">−{documentMoney(discount)}</dd></div>}
          <div className="flex justify-between gap-3 border-t-2 border-navy-900 pt-2 text-base font-semibold text-navy-900"><dt>Total</dt><dd>{documentMoney(total)}</dd></div>
          {extraRows.map((row) => (
            <div key={row.label} className={cn("flex justify-between gap-3", row.strong ? "font-semibold" : "text-navy-600")}><dt>{row.label}</dt><dd className={EXTRA_TONE[row.tone ?? "muted"]}>{row.value}</dd></div>
          ))}
        </dl>
      </div>
    </>
  );
}

function ItemRow({ item, index }: { item: LineItem; index: number }) {
  const discount = num(item.discount);
  return (
    <tr>
      <td className={cn(TD, "text-navy-400")}>{index + 1}</td>
      <td className={cn(TD, "font-medium text-navy-900")}><span className="break-words">{item.product_name}</span></td>
      <td className={cn(TD, "text-right text-navy-700")}>{qty(item.quantity)}</td>
      <td className={cn(TD, "text-right text-navy-700")}>{documentMoney(item.unit_price)}</td>
      <td className={cn(TD, "text-right", discount > 0 ? "text-danger-600" : "text-navy-300")}>{discount > 0 ? `−${documentMoney(discount)}` : "—"}</td>
      <td className={cn(TD, "text-right font-semibold text-navy-900")}>{documentMoney(item.line_total)}</td>
    </tr>
  );
}

function TotalRow({ label, value, valueClassName, first }: { label: string; value: string; valueClassName?: string; first?: boolean }) {
  return (
    <tr>
      <th scope="row" colSpan={5} className={cn("pl-5 pr-3 pb-1 text-right text-sm font-normal text-navy-500", first ? "border-t border-navy-100 pt-4" : "pt-1")}>{label}</th>
      <td className={cn("pb-1 pl-3 pr-5 text-right tabular-nums text-navy-800", first ? "border-t border-navy-100 pt-4" : "pt-1", valueClassName)}>{value}</td>
    </tr>
  );
}
