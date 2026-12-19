"use client";

/** Leads per variant. Shown only when the tenant has a dropdown product field (Settings -> Product fields). */

import { rupees } from "../../sales/format";
import { rate } from "../format";
import type { VariantGroup } from "../types";

export default function VariantSection({ groups }: { groups: VariantGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <section aria-label="Variants" className="space-y-3">
      <div>
        <h2 className="font-['Sora',system-ui,sans-serif] text-[17px] font-bold tracking-[-0.01em] text-[#0B3D2E]">Variants</h2>
        <p className="text-xs text-[#6B7080]">Which choice of each product field gets the leads</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {groups.map((group) => {
          const max = Math.max(1, ...group.options.map((o) => o.leads));
          return (
            <div key={group.field} className="min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6">
              <h3 className="font-['Sora',system-ui,sans-serif] text-[15px] font-bold text-[#0B3D2E]">{group.label}</h3>
              <ul className="mt-4 space-y-3.5">
                {group.options.map((o, i) => (
                  <li key={o.value} className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${i === 0 && o.leads > 0 ? "bg-[#0B3D2E] text-white" : "bg-[#E7F5EE] text-[#0E4D3A]"}`}>{i + 1}</span>
                        <span className={`min-w-0 truncate font-medium ${o.leads === 0 ? "text-[#9AA0AC]" : "text-[#1A1C21]"}`}>{o.value}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-[#6B7080]">
                        <span className="font-semibold text-[#1A1C21]">{o.leads}</span> leads · <span className="font-semibold text-[#0E7A4F]">{o.sold_leads} sold</span> · {rate(o.conversion_rate)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EEF3F0]">
                      <div className="h-full rounded-full bg-[#0E7A4F]" style={{ width: `${(o.leads / max) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#8A8F9C]">{o.products} {o.products === 1 ? "product" : "products"}{Number(o.sales_value) > 0 ? ` · ${rupees(o.sales_value)} sold` : ""}</p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
