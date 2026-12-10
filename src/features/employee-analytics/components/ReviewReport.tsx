"use client";

/**
 * "Download PDF" for one person. The sheet is built only while printing and placed straight under <body>,
 * so the browser's own "Save as PDF" gets a clean A4 document without the sidebar, buttons or scroll areas.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { formatDate, initials } from "@/lib/shared/format";
import { describeDelta, formatValue } from "../kpi";
import type { Kind, Metric, SummaryData } from "../types";

const GROUPS: [string, string[]][] = [
  ["Sales", ["sales_value", "sales_count", "avg_deal"]],
  ["Leads", ["leads_assigned", "leads_contacted", "contact_rate", "leads_converted", "conversion_rate", "median_response_min"]],
  ["Activity", ["activities", "calls", "connect_rate"]],
  ["Follow-ups", ["followups_completed", "on_time_rate", "overdue"]],
  ["Quotes", ["quotes_sent", "quote_win_rate"]],
];
const HEADLINE = ["sales_value", "leads_converted", "activities", "followups_completed", "overdue"];
const PACE = { done: "Target met", ahead: "Ahead of pace", on_track: "On pace", behind: "Behind pace" } as const;
const metricName = (key: string) => (key === "leads_converted" ? "Conversions" : key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
/** Paise are noise on a review sheet. */
const show = (value: number | string | null, kind: Kind) => formatValue(kind === "money" && value !== null ? Math.round(Number(value)) : value, kind);
// Arrows and wording carry the meaning too, so the sheet still reads on a black and white printer.
const TONE = { good: "text-[#0E7A4F]", bad: "text-[#B42323]", flat: "text-[#666]", new: "text-[#0E7A4F]" };
const FLAG = {
  bad: "border-[#B42323] bg-[#FDF0F0]", warn: "border-[#C77D00] bg-[#FFF6E8]",
  info: "border-[#1D5BBF] bg-[#F0F5FF]", good: "border-[#0E7A4F] bg-[#EEF8F2]",
};

const H = "mt-2 mb-1 flex break-after-avoid items-center gap-2 font-['Sora',system-ui,sans-serif] text-[12px] font-bold text-[#0B3D2E] after:h-px after:flex-1 after:bg-[#CFE3D8]";
const TH = "bg-[#0E4D3A] px-2 py-1 text-left text-[10px] font-semibold text-white";
const TD = "border-b border-[#E3E9E6] px-2 py-0";

function Change({ cell }: { cell: Metric }) {
  const d = describeDelta(cell, cell.kind, cell.better);
  return d ? <span className={`font-semibold ${TONE[d.tone]}`}>{d.text}</span> : <span className="text-[#999]">—</span>;
}

function Sheet({ data, author, head }: { data: SummaryData; author: string; head: boolean }) {
  const e = data.employee;
  const team = head ? data.team : null;
  const month = new Date(`${data.targets.month}T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const open = [
    { label: "Open leads", value: data.live.open_leads },
    { label: "Never contacted", value: data.live.uncontacted_leads },
    { label: "Pending follow-ups", value: data.live.pending_followups },
    { label: "Overdue", value: data.live.overdue_followups },
    ...(team?.sales_rank ? [{ label: `Sales rank of ${team.size}`, value: `#${team.sales_rank}` }] : []),
  ];
  return (
    <article className="crm-report hidden bg-white p-[8mm] text-[10px] leading-snug text-[#17201C] [box-decoration-break:clone] [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:block" aria-label="Performance review">
      {/* No page margin, so the browser has nowhere to print its own date and web address; the sheet pads itself. */}
      <style>{"@page { size: A4; margin: 0; }"}</style>

      <header className="flex items-center gap-4 rounded-2xl bg-[#0E4D3A] px-5 py-2.5 text-white">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0E4D3A]" aria-hidden="true">{initials(e.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-[#A9D6C0]">Performance review</p>
          <h1 className="break-words font-['Sora',system-ui,sans-serif] text-[20px] font-bold leading-tight">{e.name}</h1>
          <p className="text-[#D5EADF]">{[e.role_name, e.branch, e.manager ? `Reports to ${e.manager}` : null, e.joined ? `Joined ${formatDate(e.joined)}` : null].filter(Boolean).join(", ")}</p>
        </div>
        <div className="shrink-0 text-right text-[#D5EADF]">
          <p className="font-['Sora',system-ui,sans-serif] text-[12px] font-bold text-white">{formatDate(data.period.date_from)} to {formatDate(data.period.date_to)}</p>
          <p>Compared with {formatDate(data.previous_period.date_from)} to {formatDate(data.previous_period.date_to)}</p>
          <p>Prepared by {author} on {formatDate(new Date().toISOString())}</p>
        </div>
      </header>

      <ul className="mt-2 grid grid-cols-5 gap-2" aria-label="Headline figures">
        {HEADLINE.filter((key) => data.kpis[key]).map((key) => {
          const m = data.kpis[key];
          return (
            <li key={key} className="min-w-0 rounded-xl border border-[#D8E6DF] bg-[#F6FAF8] px-2.5 py-1">
              <p className="text-[9.5px] text-[#5F6B65]">{m.label}</p>
              <p className="font-['Sora',system-ui,sans-serif] text-[18px] font-bold leading-tight tabular-nums">{show(m.value, m.kind)}</p>
              <p className="text-[9.5px]"><Change cell={m} /></p>
            </li>
          );
        })}
      </ul>

      <h2 className={H}>What stands out</h2>
      {data.flags.length === 0 ? <p>Nothing unusual in this period.</p> : (
        <ul className="grid grid-cols-2 gap-1.5">
          {data.flags.slice(0, 4).map((f) => <li key={f.code} className={`rounded-md border-l-4 px-2.5 py-1 ${FLAG[f.tone]}`}><b className="block">{f.title}</b>{f.detail}</li>)}
        </ul>
      )}

      <h2 className={H}>Scorecard</h2>
      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr>
            <th scope="col" className={`${TH} rounded-l-md`}>Measure</th>
            <th scope="col" className={`${TH} text-right`}>This period</th>
            <th scope="col" className={`${TH} text-right`}>Before</th>
            <th scope="col" className={`${TH} text-right ${team ? "" : "rounded-r-md"}`}>Change</th>
            {team ? <th scope="col" className={`${TH} rounded-r-md text-right`}>Team average</th> : null}
          </tr>
        </thead>
        {GROUPS.map(([group, keys]) => (
          <tbody key={group} className="break-inside-avoid">
            <tr><th scope="rowgroup" colSpan={team ? 5 : 4} className="bg-[#EAF4EF] px-2 py-0 text-left text-[9.5px] font-bold text-[#0E4D3A]">{group}</th></tr>
            {keys.filter((key) => data.kpis[key]).map((key) => {
              const m = data.kpis[key];
              return (
                <tr key={key}>
                  <th scope="row" className={`${TD} text-left font-normal`}>{m.label}</th>
                  <td className={`${TD} text-right font-bold`}>{show(m.value, m.kind)}</td>
                  <td className={`${TD} text-right text-[#5F6B65]`}>{show(m.previous, m.kind)}</td>
                  <td className={`${TD} text-right`}><Change cell={m} /></td>
                  {team ? <td className={`${TD} text-right text-[#5F6B65]`}>{show(team.average[key] ?? null, m.kind)}</td> : null}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      <h2 className={H}>Targets for {month}</h2>
      {data.targets.items.length === 0 ? <p className="text-[#5F6B65]">No targets were set.</p> : (
        <ul className="space-y-1">
          {data.targets.items.map((t) => {
            const kind = t.metric === "sales_value" ? "money" : "count";
            const behind = t.pace === "behind";
            return (
              <li key={t.metric} className="flex break-inside-avoid items-center gap-3">
                <span className="w-[30mm] shrink-0">{metricName(t.metric)}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#E3E9E6]" aria-hidden="true">
                  <span className={`block h-full rounded-full ${behind ? "bg-[#C77D00]" : "bg-[#0E7A4F]"}`} style={{ width: `${Math.min(100, t.percent ?? 0)}%` }} />
                </span>
                <span className="shrink-0 tabular-nums"><b>{show(t.achieved, kind)}</b> of {show(t.target, kind)}</span>
                <span className={`w-[34mm] shrink-0 text-right font-semibold ${behind ? "text-[#9A5B00]" : "text-[#0E7A4F]"}`}>{t.percent ?? 0}%, {PACE[t.pace]}</span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="break-inside-avoid">
        <h2 className={H}>Open work on the day of printing</h2>
        <ul className="flex gap-2">
          {open.map((o) => (
            <li key={o.label} className="flex-1 flex items-baseline gap-1.5 rounded-lg border border-[#D8E6DF] px-2.5 py-1">
              <b className="font-['Sora',system-ui,sans-serif] text-[14px] tabular-nums">{o.value}</b>
              <span className="text-[9.5px] text-[#5F6B65]">{o.label}</span>
            </li>
          ))}
        </ul>

        <h2 className={H}>Manager&apos;s comments</h2>
        <div className="space-y-[5mm] rounded-lg border border-[#C5D3CC] px-3 pb-2 pt-[5mm]" aria-hidden="true">
          <div className="border-b border-dashed border-[#C5D3CC]" />
          <div className="border-b border-dashed border-[#C5D3CC]" />
        </div>
        <div className="mt-[7mm] flex justify-between gap-10">
          <p className="flex-1 border-t border-[#555] pt-1">Employee signature and date</p>
          <p className="flex-1 border-t border-[#555] pt-1">Manager signature and date</p>
        </div>

        <p className="mt-2 text-[8.5px] text-[#6B7670]">
          Conversions are leads this person converted in the period, however old the lead. New-lead conversion rate is the share of leads assigned in the period that have converted. Sales are credited to the person who recorded them.
        </p>
      </div>
    </article>
  );
}

interface Props { data: SummaryData; author: string; head: boolean; disabled: boolean }

export default function DownloadReview({ data, author, head, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const restore = useRef<(() => void) | null>(null);

  // Leaving the page must not leave the print rules or the report's title behind.
  useEffect(() => () => restore.current?.(), []);

  function print() {
    restore.current?.();
    // Safari only opens the print window when asked during the click itself, so the sheet is put on the page first.
    flushSync(() => setOpen(true));
    const title = document.title;
    const done = () => {
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("crm-printing");
      document.title = title;
      restore.current = null;
      setOpen(false);
    };
    restore.current = done;
    // The page title becomes the suggested file name.
    document.title = `${data.employee.name} - performance review ${data.period.date_from} to ${data.period.date_to}`;
    document.body.classList.add("crm-printing");
    window.addEventListener("afterprint", done);
    window.print();
  }

  return (
    <div className="flex w-full flex-col items-stretch gap-1 sm:w-auto sm:items-end">
      <button type="button" onClick={print} disabled={disabled}
        className="min-h-11 rounded-full bg-[#0E7A4F] px-5 text-[14px] font-semibold text-white hover:bg-[#0E4D3A] disabled:opacity-60">
        Download PDF
      </button>
      {/* The browser can refuse to open the window and says nothing. The sheet is still ready for its own print command. */}
      {open ? <p role="status" className="text-xs text-[#6B7080]">No print window? Press ⌘P (Ctrl+P on Windows).</p> : null}
      {open ? createPortal(<Sheet data={data} author={author} head={head} />, document.body) : null}
    </div>
  );
}
