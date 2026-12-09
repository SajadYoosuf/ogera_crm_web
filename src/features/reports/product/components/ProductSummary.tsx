"use client";

/** Product summary: the hero band, the best product / best converter / best variant, and the share of leads per product. */

import { rupees } from "../../sales/format";
import ReportHero from "../../components/ReportHero";
import { rate } from "../format";
import type { ProductRow, ProductSummary } from "../types";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";
const n = (value: number | undefined) => (value ?? 0).toLocaleString("en-IN");

export function ProductHero({ summary, loading }: { summary: ProductSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="Which products draw the most leads, how many get quoted and sold, and which variants people ask for."
      label="Leads asking for products"
      value={n(s?.leads)}
      sub={`across ${n(s?.products_with_leads)} of ${n(s?.products_listed)} products in this period`}
      loading={loading && !s}
      facts={[
        { label: "Conversion rate", value: rate(s?.conversion_rate) },
        { label: "Interest value", value: rupees(s?.interest_value) },
      ]}
      stats={[
        { label: "Products with leads", value: n(s?.products_with_leads), sub: `of ${n(s?.products_listed)} listed`, dot: "#E7F5EE" },
        { label: "Quoted", value: n(s?.quoted_leads), sub: "leads with a live quotation", dot: "#FBBF24" },
        { label: "Sold", value: n(s?.sold_leads), sub: `${rate(s?.conversion_rate)} conversion`, dot: "#2DD4BF" },
        { label: "Sales value", value: rupees(s?.sales_value), sub: "from those leads", dot: "#4ADE80" },
      ]}
    />
  );
}

function Spotlight({ title, hint, loading, empty, children }: { title: string; hint: string; loading: boolean; empty: string; children: React.ReactNode }) {
  return (
    <div className={`${PANEL} relative overflow-hidden`}>
      <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#E7F5EE]" aria-hidden="true" />
      <h2 className={`${H2} relative`}>{title}</h2>
      <p className="relative mt-0.5 text-xs text-[#6B7080]">{hint}</p>
      {loading ? <div className="mt-4 h-12 animate-pulse rounded-xl bg-[#F0F0F3]" /> : children ?? <p className="relative mt-4 text-sm text-[#6B7080]">{empty}</p>}
    </div>
  );
}

export default function ProductInsights({ summary, rows, loading }: { summary: ProductSummary | null; rows: ProductRow[]; loading: boolean }) {
  const skeleton = loading && !summary;
  const top = summary?.top_product ?? null;
  const best = summary?.top_by_conversion ?? null;
  const variant = summary?.top_variant ?? null;
  const shares = rows.filter((r) => r.leads > 0).slice(0, 7);

  return (
    <section aria-label="Highlights" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1">
        <Spotlight title="Most leads" hint="The product people ask for most" loading={skeleton} empty="No leads in this period.">
          {top ? (
            <p className="relative mt-4 truncate text-[18px] font-semibold text-[#1A1C21]">{top.name}
              <span className="ml-2 font-['Sora',system-ui,sans-serif] text-[26px] font-bold tabular-nums text-[#0B3D2E]">{n(top.leads)}</span>
              <span className="ml-1 text-xs font-normal text-[#6B7080]">leads</span>
            </p>
          ) : null}
        </Spotlight>
        {summary?.has_variants || skeleton ? (
          <Spotlight title="Most wanted variant" hint="The variant choice with the most leads" loading={skeleton} empty="No variant has leads yet.">
            {variant ? (
              <p className="relative mt-4 truncate text-[18px] font-semibold text-[#1A1C21]">{variant.field_label}: {variant.value}
                <span className="ml-2 font-['Sora',system-ui,sans-serif] text-[26px] font-bold tabular-nums text-[#0E7A4F]">{n(variant.leads)}</span>
                <span className="ml-1 text-xs font-normal text-[#6B7080]">leads</span>
              </p>
            ) : null}
          </Spotlight>
        ) : (
          <Spotlight title="Best conversion" hint="The product whose leads buy most" loading={skeleton} empty="No sales yet.">
            {best ? (
              <p className="relative mt-4 truncate text-[18px] font-semibold text-[#1A1C21]">{best.name}
                <span className="ml-2 font-['Sora',system-ui,sans-serif] text-[26px] font-bold tabular-nums text-[#0E7A4F]">{best.conversion_rate}%</span>
                <span className="ml-1 text-xs font-normal text-[#6B7080]">of {best.leads}</span>
              </p>
            ) : null}
          </Spotlight>
        )}
      </div>

      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className={H2}>Which products get the leads</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">Share of leads, with the sold part in green</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-8 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : shares.length === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No products were attached to a lead in this period.</p>
        ) : (
          <ul className="mt-5 space-y-3.5">
            {shares.map((r) => (
              <li key={r.product_id} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate font-medium text-[#1A1C21]">{r.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-[#6B7080]">
                    <span className="font-semibold text-[#1A1C21]">{r.leads}</span> leads · {rate(r.share)} · <span className="font-semibold text-[#0E7A4F]">{r.sold_leads} sold</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[#EEF3F0]" role="img" aria-label={`${r.name}: ${r.share ?? 0}% of leads`}>
                  <div className="relative h-full rounded-full bg-[#9ED8B8]" style={{ width: `${Math.max(r.share ?? 0, 2)}%` }}>
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#0E7A4F]" style={{ width: `${r.conversion_rate ?? 0}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
