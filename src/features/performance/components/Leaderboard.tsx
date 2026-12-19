"use client";

/** Team leaderboard: a table on wide screens and cards on phones. Tap a person to focus the page on them. */

import { useState } from "react";
import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import type { EmployeeRow } from "../api/types";
import Panel from "./Panel";

type SortKey = "converted" | "calls" | "activities";

const SORT_LABEL: Record<SortKey, string> = { converted: "Conversions", calls: "Calls", activities: "Activities" };
const BAR: Record<SortKey, string> = { converted: "#0E7A4F", calls: "#1565D8", activities: "#B45309" };
const MEDAL = ["#C79B2F", "#8FA1B3", "#A86A42"];

const overdueTone = (n: number) => (n > 3 ? { bg: "#FDE2E6", fg: "#B4233F" } : n > 0 ? { bg: "#FEF0CE", fg: "#9A5B05" } : { bg: "#DCF5E6", fg: "#157A44" });

interface Props {
  rows: EmployeeRow[];
  onSelectEmployee?: (id: number | null, name?: string) => void;
  selectedEmployee?: number | null;
}

function Person({ row }: { row: EmployeeRow }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarTint(row.name)}`} aria-hidden="true">{initials(row.name)}</span>
      <span className="min-w-0">
        <span className="block truncate text-[13.5px] font-semibold text-[#1A1C21]">{row.name}</span>
        <span className="block truncate text-xs text-[#8A8F9C]">{row.role_name}</span>
      </span>
    </span>
  );
}

const Rank = ({ n }: { n: number }) => (
  <span className="font-['Sora',system-ui,sans-serif] text-[14px] font-bold tabular-nums" style={{ color: MEDAL[n - 1] ?? "#9AA0AC" }}>{n}</span>
);

const Overdue = ({ n }: { n: number }) => {
  const tone = overdueTone(n);
  return <span className="inline-block min-w-8 rounded-full px-2 py-0.5 text-center text-[12px] font-semibold tabular-nums" style={{ background: tone.bg, color: tone.fg }}>{n}</span>;
};

export default function Leaderboard({ rows, onSelectEmployee, selectedEmployee }: Props) {
  const [sort, setSort] = useState<SortKey>("converted");
  const sorted = [...rows].sort((a, b) => b[sort] - a[sort] || a.name.localeCompare(b.name));
  const max = sorted[0]?.[sort] ?? 0;
  const pick = (row: EmployeeRow) => onSelectEmployee?.(selectedEmployee === row.employee_id ? null : row.employee_id, row.name);
  const label = (row: EmployeeRow, i: number) => `${row.name}, rank ${i + 1}, ${row[sort]} ${SORT_LABEL[sort].toLowerCase()}`;

  return (
    <Panel
      title="Team leaderboard"
      hint={selectedEmployee != null ? "Tap the highlighted person again to see the whole team" : "Tap a person to focus the page on them"}
      action={
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-[#F1F4F2] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Rank by">
          {(Object.keys(SORT_LABEL) as SortKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              aria-pressed={sort === key}
              className={`min-h-9 shrink-0 rounded-full px-3 text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0E4D3A] ${
                sort === key ? "bg-white text-[#0E4D3A] shadow-[0_1px_2px_rgba(11,61,46,0.12)]" : "text-[#6B7080] hover:text-[#1A1C21]"
              }`}
            >
              {SORT_LABEL[key]}
            </button>
          ))}
        </div>
      }
    >
      {sorted.length === 0 ? (
        <p className="py-4 text-sm text-[#6B7080]">No team data for this period.</p>
      ) : (
        <>
          <ul className="space-y-2 md:hidden" aria-label="Team ranking">
            {sorted.map((row, i) => (
              <li key={row.employee_id}>
                <button
                  type="button"
                  onClick={() => pick(row)}
                  aria-pressed={selectedEmployee === row.employee_id}
                  aria-label={label(row, i)}
                  className={`block w-full min-w-0 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] ${selectedEmployee === row.employee_id ? "border-[#0E7A4F] bg-[#F1FAF5]" : "border-[#EDF0EE] bg-white"}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="w-5 shrink-0 text-center"><Rank n={i + 1} /></span>
                    <span className="min-w-0 flex-1"><Person row={row} /></span>
                    <Overdue n={row.overdue} />
                  </span>
                  <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
                    <span className="perf-grow block h-full rounded-full" style={{ width: `${max > 0 ? (row[sort] / max) * 100 : 0}%`, background: BAR[sort] }} />
                  </span>
                  <span className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    {(["converted", "calls", "activities"] as SortKey[]).map((key) => (
                      <span key={key} className="min-w-0"><span className="block text-[#8A8F9C]">{SORT_LABEL[key]}</span><span className="font-['Sora',system-ui,sans-serif] text-[15px] font-bold tabular-nums text-[#1A1C21]">{row[key]}</span></span>
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="-mx-1 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[560px] border-collapse">
              <caption className="sr-only">Team ranking by {SORT_LABEL[sort]}</caption>
              <thead>
                <tr className="border-b border-[#EDF0EE] text-left text-[11px] font-semibold text-[#8A8F9C]">
                  <th scope="col" className="w-10 px-3 py-2.5">#</th>
                  <th scope="col" className="px-3 py-2.5">Employee</th>
                  {(["converted", "calls", "activities"] as SortKey[]).map((key) => (
                    <th key={key} scope="col" className={`px-3 py-2.5 text-right ${key === sort ? "text-[#0E4D3A]" : ""}`}>{SORT_LABEL[key]}</th>
                  ))}
                  <th scope="col" className="px-3 py-2.5 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, i) => {
                  const selected = selectedEmployee === row.employee_id;
                  return (
                    <tr
                      key={row.employee_id}
                      onClick={() => pick(row)}
                      className={`cursor-pointer border-b border-[#F1F4F2] transition-colors last:border-0 hover:bg-[#F4FBF7] ${selected ? "bg-[#E7F5EE]" : ""}`}
                    >
                      <td className="px-3 py-3"><Rank n={i + 1} /></td>
                      <td className="max-w-[260px] px-3 py-3">
                        {/* The button is the keyboard and screen reader target for the whole row. */}
                        <button type="button" onClick={(event) => { event.stopPropagation(); pick(row); }} aria-pressed={selected} aria-label={label(row, i)} className="block w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
                          <Person row={row} />
                        </button>
                      </td>
                      {(["converted", "calls", "activities"] as SortKey[]).map((key) => (
                        <td key={key} className="px-3 py-3 text-right">
                          <span className={`font-['Sora',system-ui,sans-serif] text-[14px] tabular-nums ${key === sort ? "font-bold text-[#0B3D2E]" : "font-semibold text-[#3A3E4A]"}`}>{row[key]}</span>
                          {key === sort ? (
                            <span className="ml-auto mt-1.5 block h-1 w-16 overflow-hidden rounded-full bg-[#EEF3F0]" aria-hidden="true">
                              <span className="perf-grow block h-full rounded-full" style={{ width: `${max > 0 ? (row[key] / max) * 100 : 0}%`, background: BAR[sort] }} />
                            </span>
                          ) : null}
                        </td>
                      ))}
                      <td className="px-3 py-3 text-right"><Overdue n={row.overdue} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  );
}
