"use client";

/** The pieces of the team screen: totals, where to look, who sold, and the list of people. */

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { describeDelta, FLAG_STYLE, formatValue, timeAgo } from "../kpi";
import { type FocusGroup, sellers } from "../team";
import type { DirectoryRow, Flag, Metric } from "../types";
import { Sparkline } from "./charts";
import { Avatar, Card, Delta, Note } from "./ui";

const TOTALS = ["sales_value", "leads_converted", "conversion_rate", "activities", "followups_completed"] as const;
const NUMBER = "font-['Sora',system-ui,sans-serif] font-bold leading-none tabular-nums";

export function TotalsBand({ kpis }: { kpis: Record<string, Metric> }) {
  return (
    <ul aria-label="Team totals" className="grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border border-[#E6EBE8] bg-[#E6EBE8] lg:grid-cols-[1.5fr_repeat(4,1fr)]">
      {TOTALS.map((key, i) => {
        const k = kpis[key];
        const lead = i === 0;
        return (
          <li key={key} className={`min-w-0 p-4 sm:p-5 ${lead ? "col-span-2 bg-[#0E4D3A] lg:col-span-1" : "bg-white"}`}>
            <p className={`truncate text-[13px] ${lead ? "text-[#CDE7DA]" : "text-[#5F6672]"}`}>{k.label}</p>
            <p className={`${NUMBER} mt-2.5 truncate ${lead ? "text-[32px] text-white" : "text-[24px] text-[#1A1C21]"}`}>{formatValue(k.value, k.kind)}</p>
            <div className={`mt-2.5 ${lead ? "[&>span:not([class*=rounded])]:text-[#CDE7DA]" : ""}`}><Delta cell={k} kind={k.kind} better={k.better} /></div>
          </li>
        );
      })}
    </ul>
  );
}

export function FocusPanel({ groups, size, active, onPick }: { groups: FocusGroup[]; size: number; active: string | null; onPick: (code: string | null) => void }) {
  return (
    <Card title="Where to look" hint="Pick one to see those people in the list.">
      {groups.length === 0 ? <Note>Nothing needs attention in this period.</Note> : (
        <ul className="space-y-1">
          {groups.map((g) => {
            const color = FLAG_STYLE[g.urgent ? "bad" : "warn"].dot;
            const on = active === g.code;
            return (
              <li key={g.code}>
                <button type="button" aria-pressed={on} onClick={() => onPick(on ? null : g.code)}
                  className={`flex min-h-11 w-full min-w-0 flex-col justify-center rounded-xl px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-[#0E4D3A] ${on ? "bg-[#EAF5EF]" : "hover:bg-[#F7F9F8]"}`}>
                  <span className="flex items-baseline justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate font-semibold text-[#1A1C21]">{g.label}</span>
                    <span className="shrink-0 tabular-nums text-[#6B7080]">{g.count} of {size}</span>
                  </span>
                  <span className="mt-1.5 block h-1.5 rounded-full bg-[#F0F3F1]"><i className="block h-1.5 rounded-full" style={{ width: `${(g.count * 100) / Math.max(1, size)}%`, background: color }} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function SellersPanel({ rows, href }: { rows: DirectoryRow[]; href: (id: number) => string }) {
  const { top, max, others, none } = sellers(rows);
  const rest = [others > 0 ? `${others} more with sales` : "", none > 0 ? `${none} with no sales` : ""].filter(Boolean).join(", ");
  return (
    <Card title="Who sold" hint="Sales value in this period.">
      {top.length === 0 ? <Note>No sales recorded in this period.</Note> : (
        <ul className="space-y-3">
          {top.map((r) => (
            <li key={r.id}>
              <Link href={href(r.id)} className="block min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
                <span className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate text-[#3A3E4A]">{r.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-[#1A1C21]">{formatValue(r.metrics.sales_value.value, "money")}</span>
                </span>
                <span className="mt-1.5 block h-2.5 rounded-r bg-[#F0F3F1]"><i className="block h-2.5 rounded-r bg-[#0E7A4F]" style={{ width: `${Math.max(2, (Number(r.metrics.sales_value.value) * 100) / max)}%` }} /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {top.length > 0 && rest ? <p className="mt-3 text-xs text-[#8A8F9C]">{rest}</p> : null}
    </Card>
  );
}

const lastActive = (r: DirectoryRow) => (r.last_activity_at ? `Active ${timeAgo(r.last_activity_at)}` : "Never active");

/** A zero is quiet, so the figures that matter stand out. */
const Figure = ({ m, strong = false }: { m: Metric; strong?: boolean }) => (
  <span className={`tabular-nums ${Number(m.value ?? 0) === 0 ? "text-[#9AA1AC]" : "text-[#1A1C21]"} ${strong ? "text-[15px] font-semibold" : ""}`}>{formatValue(m.value, m.kind)}</span>
);

/** In the list only a real change is shown; "no change" on every row says nothing. */
const Trend = ({ m }: { m: Metric }) => {
  const d = describeDelta(m, m.kind, m.better);
  return d && d.tone !== "flat" ? <Delta cell={m} kind={m.kind} better={m.better} /> : null;
};

function Flags({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return <span className="text-xs text-[#8A8F9C]">Nothing unusual</span>;
  return (
    <ul className="flex min-w-0 flex-col items-start gap-1.5">
      {flags.slice(0, 2).map((f) => (
        <li key={f.code} title={f.detail} className="flex min-w-0 items-start gap-2 text-[12.5px] leading-snug" style={{ color: FLAG_STYLE[f.tone].fg }}>
          <i aria-hidden className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: FLAG_STYLE[f.tone].dot }} />
          <span className="min-w-0 break-words font-medium">{f.title}</span>
        </li>
      ))}
      {flags.length > 2 ? <li className="pl-3.5 text-xs text-[#8A8F9C]">{flags.length - 2} more</li> : null}
    </ul>
  );
}

const Overdue = ({ m }: { m: Metric }) => (Number(m.value ?? 0) > 0
  ? <span className="inline-flex whitespace-nowrap rounded-full bg-[#FDECEC] px-2 py-0.5 text-[11.5px] font-semibold text-[#B42323]">{formatValue(m.value, m.kind)} overdue</span>
  : <span className="text-xs text-[#8A8F9C]">None overdue</span>);

function Target({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-[#8A8F9C]">No target</span>;
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="text-[13px] font-semibold tabular-nums text-[#1A1C21]">{value}%</span>
      <span className="h-1.5 w-full max-w-24 rounded-full bg-[#F0F3F1]"><i className="block h-1.5 rounded-full" style={{ width: `${Math.min(100, value)}%`, background: value >= 90 ? "#0E7A4F" : value >= 50 ? "#3E9A6F" : "#E59A1A" }} /></span>
    </span>
  );
}

function Person({ r, href, sub }: { r: DirectoryRow; href: string; sub: string }) {
  return (
    <Link href={href} className="flex min-h-11 min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
      <Avatar name={r.name} size={38} />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-[#1A1C21] group-hover:underline">{r.name}</span>
        <span className="block truncate text-xs text-[#8A8F9C]">{sub}</span>
      </span>
    </Link>
  );
}

export function Roster({ rows, spark_days, href }: { rows: DirectoryRow[]; spark_days: number; href: (id: number) => string }) {
  const router = useRouter();
  // The whole row opens the person. The name stays a real link, for the keyboard and for "open in new tab".
  const openRow = (event: MouseEvent, to: string) => {
    if ((event.target as HTMLElement).closest("a") || window.getSelection()?.toString()) return;
    if (event.metaKey || event.ctrlKey) window.open(to, "_blank", "noopener");
    else router.push(to);
  };
  const targets = rows.some((r) => r.attainment !== null);
  const best = Math.max(0, ...rows.map((r) => Number(r.metrics.sales_value.value ?? 0)));
  const where = (r: DirectoryRow) => [r.role_name, r.branch].filter(Boolean).join(", ");
  const leads = (r: DirectoryRow) => (
    <>
      <span className="flex flex-wrap items-baseline gap-x-1.5"><Figure m={r.metrics.leads_converted} strong /><span className="text-xs text-[#6B7080]">converted</span></span>
      {r.metrics.conversion_rate.value !== null ? <span className="block text-xs text-[#8A8F9C]">{formatValue(r.metrics.conversion_rate.value, "rate")} of leads</span> : null}
      {r.metrics.median_response_min.value !== null ? <span className="block text-xs text-[#8A8F9C]">First reply in {formatValue(r.metrics.median_response_min.value, "minutes")}</span> : null}
    </>
  );
  const activity = (r: DirectoryRow, width: number) => (
    <span className="flex items-center gap-2">
      <Figure m={r.metrics.activities} strong />
      <Sparkline values={r.spark} label={`${r.name} activity, last ${spark_days} days`} width={width} height={24} />
    </span>
  );
  const sales = (r: DirectoryRow) => (
    <span className="flex flex-col items-start gap-1">
      <Figure m={r.metrics.sales_value} strong />
      <span className="h-1 w-full max-w-28 rounded-full bg-[#F0F3F1]"><i className="block h-1 rounded-full bg-[#0E7A4F]" style={{ width: best ? `${(Number(r.metrics.sales_value.value ?? 0) * 100) / best}%` : 0 }} /></span>
      <Trend m={r.metrics.sales_value} />
    </span>
  );
  const followups = (r: DirectoryRow) => (
    <span className="flex flex-col items-start gap-1">
      <span className="flex items-baseline gap-1.5"><Figure m={r.metrics.followups_completed} strong /><span className="text-xs text-[#6B7080]">done</span></span>
      <Overdue m={r.metrics.overdue} />
    </span>
  );

  return (
    <>
      <div className="hidden lg:block">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-[#E6EBE8] text-left text-xs text-[#6B7080]">
              <th scope="col" className="w-[24%] pb-2.5 font-medium">Employee</th>
              <th scope="col" className="pb-2.5 pl-3 font-medium">Sales</th>
              <th scope="col" className="pb-2.5 pl-3 font-medium">Leads</th>
              <th scope="col" className="pb-2.5 pl-3 font-medium">Activity</th>
              <th scope="col" className="pb-2.5 pl-3 font-medium">Follow-ups</th>
              {targets ? <th scope="col" className="w-[10%] pb-2.5 pl-3 font-medium">Target</th> : null}
              <th scope="col" className="w-[22%] pb-2.5 pl-3 font-medium">What to check</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={(event) => openRow(event, href(r.id))} className="group cursor-pointer border-t border-[#EEF1EF] align-top transition-colors hover:bg-[#F1FAF5]">
                <th scope="row" className="py-4 pr-2 text-left font-normal"><Person r={r} href={href(r.id)} sub={where(r)} /></th>
                <td className="py-4 pl-3">{sales(r)}</td>
                <td className="py-4 pl-3">{leads(r)}</td>
                <td className="py-4 pl-3">{activity(r, 60)}<span className="mt-1 block text-xs text-[#8A8F9C]">{lastActive(r)}</span></td>
                <td className="py-4 pl-3">{followups(r)}</td>
                {targets ? <td className="py-4 pl-3"><Target value={r.attainment} /></td> : null}
                <td className="py-4 pl-3"><Flags flags={r.flags} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {rows.map((r) => (
          <li key={r.id} onClick={(event) => openRow(event, href(r.id))} className="group min-w-0 cursor-pointer rounded-2xl border border-[#E6EBE8] p-3 transition-colors hover:border-[#0E7A4F] hover:bg-[#F1FAF5]">
            <Person r={r} href={href(r.id)} sub={`${r.role_name}, ${lastActive(r).toLowerCase()}`} />
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              <div className="min-w-0"><dt className="mb-1 text-xs text-[#6B7080]">Sales</dt><dd>{sales(r)}</dd></div>
              <div className="min-w-0"><dt className="mb-1 text-xs text-[#6B7080]">Leads</dt><dd>{leads(r)}</dd></div>
              <div className="min-w-0"><dt className="mb-1 text-xs text-[#6B7080]">Activity</dt><dd>{activity(r, 52)}</dd></div>
              <div className="min-w-0"><dt className="mb-1 text-xs text-[#6B7080]">Follow-ups</dt><dd>{followups(r)}</dd></div>
              {r.attainment !== null ? <div className="min-w-0"><dt className="mb-1 text-xs text-[#6B7080]">Target</dt><dd><Target value={r.attainment} /></dd></div> : null}
            </dl>
            <div className="mt-3 border-t border-[#EEF1EF] pt-3"><Flags flags={r.flags} /></div>
          </li>
        ))}
      </ul>
    </>
  );
}
