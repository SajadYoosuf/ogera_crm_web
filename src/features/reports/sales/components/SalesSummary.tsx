"use client";

/** Headline money, deal counts, the open/won/lost split, pending deals by stage and why deals were lost. */

import { rupees } from "../format";
import { DEAL_STYLE } from "../statusStyle";
import type { SalesReportSummary } from "../types";
import ReportHero from "../../components/ReportHero";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";

export function SalesHero({ summary, loading }: { summary: SalesReportSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="How many sales were made, how much business came in, and how many deals are still pending."
      label="Sales amount"
      value={rupees(s?.sales_amount)}
      sub="Billed on won deals in this period"
      loading={loading && !s}
      facts={[
        { label: "Quoted value (won)", value: rupees(s?.won_value) },
        { label: "Pending in pipeline", value: rupees(s?.open_value) },
      ]}
      stats={[
        { label: "Deals", value: String(s?.total ?? 0), sub: "created or closed here", dot: "#E7F5EE" },
        { label: "Pending", value: String(s?.open ?? 0), sub: `${rupees(s?.open_value)} open`, dot: "#60A5FA" },
        { label: "Won", value: String(s?.won ?? 0), sub: `${s?.win_rate == null ? "—" : `${s.win_rate}%`} win rate`, dot: "#4ADE80" },
        { label: "Lost", value: String(s?.lost ?? 0), sub: `${rupees(s?.lost_value)} missed`, dot: "#FB7185" },
      ]}
    />
  );
}

function Bars({ rows, color }: { rows: { key: string; label: string; count: number; note?: string }[]; color: string }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-[#3A3E4A]">{row.label}</span>
            <span className="flex shrink-0 items-baseline gap-2">
              {row.note ? <span className="text-xs text-[#6B7080]">{row.note}</span> : null}
              <span className="font-semibold tabular-nums text-[#1A1C21]">{row.count}</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F0F0F3]">
            <div className="h-full rounded-full" style={{ width: `${(row.count / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function SalesSummary({ summary, loading }: { summary: SalesReportSummary | null; loading: boolean }) {
  const s = summary;
  const skeleton = loading && !s;
  const total = s?.total ?? 0;
  const closed = (s?.won ?? 0) + (s?.lost ?? 0);

  return (
    <section aria-label="Breakdown" className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className={`${PANEL} lg:col-span-2`}>
          <h2 className={H2}>Deal outcome</h2>
          <p className="mt-0.5 text-xs text-[#6B7080]">{closed} closed · {s?.open ?? 0} still open</p>
          {skeleton ? (
            <div className="mt-5 h-3 animate-pulse rounded-full bg-[#F0F0F3]" />
          ) : total === 0 ? (
            <p className="mt-5 text-sm text-[#6B7080]">No deals in this period.</p>
          ) : (
            <>
              <div className="mt-5 flex h-4 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Open, won and lost deals">
                {(["won", "open", "lost"] as const).map((status) => (
                  <span key={status} style={{ width: `${((s?.[status] ?? 0) / total) * 100}%`, background: DEAL_STYLE[status].bar }} className="h-full" />
                ))}
              </div>
              <ul className="mt-4 space-y-2">
                {(["won", "open", "lost"] as const).map((status) => (
                  <li key={status} className="flex items-center gap-2 text-[13px]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: DEAL_STYLE[status].bar }} aria-hidden="true" />
                    <span className="flex-1 capitalize text-[#3A3E4A]">{status === "open" ? "Open (pending)" : status}</span>
                    <span className="font-semibold tabular-nums text-[#1A1C21]">{s?.[status] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className={`${PANEL} lg:col-span-2`}>
          <h2 className={H2}>Pending by stage</h2>
          <p className="mt-0.5 text-xs text-[#6B7080]">Open deals and how much they are worth</p>
          {skeleton ? (
            <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
          ) : (s?.by_stage.length ?? 0) === 0 ? (
            <p className="mt-5 text-sm text-[#6B7080]">Nothing pending.</p>
          ) : (
            <Bars color={DEAL_STYLE.open.bar} rows={s!.by_stage.slice(0, 6).map((row) => ({ key: row.slug, label: row.stage, count: row.count, note: rupees(row.value) }))} />
          )}
        </div>

        <div className={`${PANEL} lg:col-span-1`}>
          <h2 className={H2}>Why lost</h2>
          <p className="mt-0.5 text-xs text-[#6B7080]">Top reasons</p>
          {skeleton ? (
            <div className="mt-5 space-y-3">{[0, 1].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
          ) : (s?.loss_reasons.length ?? 0) === 0 ? (
            <p className="mt-5 text-sm text-[#6B7080]">No lost deals.</p>
          ) : (
            <Bars color={DEAL_STYLE.lost.bar} rows={s!.loss_reasons.slice(0, 5).map((row) => ({ key: row.reason, label: row.reason, count: row.count }))} />
          )}
        </div>
      </div>
    </section>
  );
}
