"use client";

/** One row per product: cards on phones, a table from md up. Every field of the report is shown. */

import { rupees } from "../../sales/format";
import { rate, variantText } from "../format";
import type { ProductRow } from "../types";

const RANK_STYLE = ["bg-[#F5C84C] text-[#5C4300]", "bg-[#D5DBE3] text-[#3A4250]", "bg-[#E8B58C] text-[#5A3414]"];
const rankClass = (rank: number) => RANK_STYLE[rank - 1] ?? "bg-[#EEF6F1] text-[#0B3D2E]";

function Name({ row }: { row: ProductRow }) {
  const variants = variantText(row.variants);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${rankClass(row.rank)}`} title={`Rank ${row.rank}`}>{row.rank}</span>
      <span className="min-w-0">
        <span className={`block truncate font-semibold ${row.leads === 0 ? "text-[#9AA0AC]" : "text-[#1A1C21]"}`}>{row.name}{!row.is_active ? <span className="ml-2 rounded-full bg-[#EEF0F2] px-2 py-0.5 text-[10px] font-semibold text-[#5F6672]">Inactive</span> : null}</span>
        <span className="block truncate text-xs text-[#8A8F9C]">{[row.sku, variants].filter(Boolean).join(" · ") || "—"}</span>
      </span>
    </span>
  );
}

function RateBar({ value }: { value: number | null }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
        <span className="block h-full rounded-full bg-[#0E7A4F]" style={{ width: `${Math.min(100, value ?? 0)}%` }} />
      </span>
      <span className="font-semibold tabular-nums text-[#1A1C21]">{rate(value)}</span>
    </span>
  );
}

function MobileCard({ row }: { row: ProductRow }) {
  const metrics: [string, string][] = [
    ["Leads", `${row.leads}${row.share == null ? "" : ` (${row.share}%)`}`],
    ["Quoted", String(row.quoted_leads)],
    ["Sold", String(row.sold_leads)],
    ["Quantity", row.quantity],
    ["Interest value", rupees(row.interest_value)],
    ["Price", rupees(row.price)],
  ];
  return (
    <li className="rounded-3xl bg-white p-4 ring-1 ring-[#DCE6E0]">
      <Name row={row} />
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-[#8A8F9C]">Sales value</p>
          <p className="truncate font-['Sora',system-ui,sans-serif] text-[22px] font-bold tabular-nums text-[#0B3D2E]">{rupees(row.sales_value)}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs text-[#8A8F9C]">Conversion rate</p>
          <p className="text-[18px] font-bold tabular-nums text-[#1A1C21]">{rate(row.conversion_rate)}</p>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#0E7A4F]" style={{ width: `${Math.min(100, row.conversion_rate ?? 0)}%` }} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 border-t border-[#EEF0F2] pt-3 text-xs">
        {metrics.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[#8A8F9C]">{label}</dt>
            <dd className="mt-0.5 break-words text-[15px] font-semibold tabular-nums text-[#1A1C21]">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-4 align-middle text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";
const NUM = `${TD} whitespace-nowrap font-semibold tabular-nums text-[#1A1C21]`;

export default function ProductTable({ rows, loading }: { rows: ProductRow[]; loading: boolean }) {
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.product_id} row={row} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1120px] border-collapse">
          <caption className="sr-only">Product report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Product</th>
              <th scope="col" className={TH}>Price</th>
              <th scope="col" className={TH}>Leads</th>
              <th scope="col" className={TH}>Quoted</th>
              <th scope="col" className={TH}>Sold</th>
              <th scope="col" className={TH}>Conversion rate</th>
              <th scope="col" className={TH}>Quantity</th>
              <th scope="col" className={TH}>Interest value</th>
              <th scope="col" className={TH}>Sales value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.product_id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                <td className={`${TD} max-w-[300px]`}><Name row={row} /></td>
                <td className={`${TD} whitespace-nowrap tabular-nums`}>{rupees(row.price)}</td>
                <td className={NUM}>{row.leads}{row.share != null ? <span className="ml-1.5 text-xs font-normal text-[#8A8F9C]">{row.share}%</span> : null}</td>
                <td className={NUM}>{row.quoted_leads}</td>
                <td className={NUM}>{row.sold_leads}</td>
                <td className={`${TD} whitespace-nowrap`}><RateBar value={row.conversion_rate} /></td>
                <td className={NUM}>{row.quantity}</td>
                <td className={`${TD} whitespace-nowrap tabular-nums`}>{rupees(row.interest_value)}</td>
                <td className={`${TD} whitespace-nowrap font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#0B3D2E]`}>{rupees(row.sales_value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
