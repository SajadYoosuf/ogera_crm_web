"use client";

import { useState } from "react";
import type { EmployeeRow } from "../api/types";

type SortKey = "converted" | "calls" | "activities";

const SORT_LABEL: Record<SortKey, string> = {
  converted: "Conversions",
  calls: "Calls",
  activities: "Activities",
};

const PRIMARY_COL_LABEL: Record<SortKey, string> = {
  converted: "Conv.",
  calls: "Calls",
  activities: "Acts.",
};

const BAR_COLOR: Record<SortKey, string> = {
  converted: "#0E7A4F",
  calls: "#1565D8",
  activities: "#B45309",
};

const ROLE_COLORS: Record<string, { bg: string; text: string }> = {
  sales_executive: { bg: "#EEF4FF", text: "#1D5BBF" },
  tele_caller: { bg: "#E7F8EE", text: "#1F9254" },
  manager: { bg: "#F1EDFF", text: "#5B3FD6" },
};

function rolePillStyle(role: string): { bg: string; text: string } {
  return ROLE_COLORS[role] ?? { bg: "#F0F0F3", text: "#4B5060" };
}

const RANK_CLASS = ["text-[#C79B2F]", "text-[#8FA1B3]", "text-[#A86A42]"];

interface Props {
  rows: EmployeeRow[];
  onSelectEmployee?: (id: number | null) => void;
  selectedEmployee?: number | null;
}

export default function Leaderboard({ rows, onSelectEmployee, selectedEmployee }: Props) {
  const [sort, setSort] = useState<SortKey>("converted");

  const sorted = [...rows].sort((a, b) => b[sort] - a[sort]);
  const maxVal = sorted[0]?.[sort] ?? 1;

  return (
    <section className="mb-5 overflow-hidden rounded-xl border border-[#E5E7EA] bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-[#E5E7EA] px-5 py-3.5">
        <h2 className="font-['Sora',system-ui,sans-serif] text-[13px] font-bold text-[#0E4D3A]">
          Team leaderboard
        </h2>
        <div className="flex gap-1" role="group" aria-label="Sort by">
          {(["converted", "calls", "activities"] as SortKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setSort(key)}
              aria-pressed={sort === key}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0E4D3A] ${
                sort === key
                  ? "bg-[rgba(14,122,79,0.08)] text-[#0E7A4F]"
                  : "bg-[#F0F0F3] text-[#8A8F9C] hover:text-[#4B5060]"
              }`}
            >
              {SORT_LABEL[key]}
            </button>
          ))}
        </div>
      </div>

      {/* Header row */}
      <div
        className="grid items-center gap-2 border-b border-[#E5E7EA] px-5 py-2"
        style={{ gridTemplateColumns: "38px 1fr 140px 68px 68px 68px" }}
        aria-hidden="true"
      >
        <span className="text-center text-[10.5px] font-semibold text-[#9AA0AC]">#</span>
        <span className="text-[10.5px] font-semibold text-[#9AA0AC]">Employee</span>
        <span className="text-right text-[10.5px] font-semibold text-[#9AA0AC]">Progress</span>
        <span className="text-right text-[10.5px] font-semibold text-[#9AA0AC]">{PRIMARY_COL_LABEL[sort]}</span>
        <span className="text-right text-[10.5px] font-semibold text-[#9AA0AC]">Calls</span>
        <span className="text-right text-[10.5px] font-semibold text-[#9AA0AC]">Overdue</span>
      </div>

      {sorted.length === 0 && (
        <p className="px-5 py-6 text-sm text-[#8A8F9C]">No team data for this period.</p>
      )}

      {sorted.map((row, i) => {
        const pct = maxVal > 0 ? (row[sort] / maxVal) * 100 : 0;
        const rc = rolePillStyle(row.role);
        const isSelected = selectedEmployee === row.employee_id;

        return (
          <button
            key={row.employee_id}
            type="button"
            onClick={() => onSelectEmployee?.(isSelected ? null : row.employee_id)}
            className={`grid w-full items-center gap-2 border-b border-[#E5E7EA] px-5 py-3 text-left last:border-b-0 hover:bg-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0E4D3A] ${isSelected ? "bg-[rgba(14,122,79,0.04)]" : ""}`}
            style={{ gridTemplateColumns: "38px 1fr 140px 68px 68px 68px" }}
            aria-label={`${row.name}, rank ${i + 1}, ${row[sort]} ${sort}`}
          >
            {/* Rank */}
            <span
              className={`font-['Sora',system-ui,sans-serif] text-center text-[17px] font-bold ${
                i < 3 ? RANK_CLASS[i] : "text-[#9AA0AC]"
              }`}
            >
              {i + 1}
            </span>

            {/* Name + role */}
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-[#0E4D3A]">{row.name}</p>
              <span
                className="mt-0.5 inline-block rounded-[4px] px-1.5 py-px text-[10px] font-semibold"
                style={{ background: rc.bg, color: rc.text }}
              >
                {row.role_name}
              </span>
            </div>

            {/* Progress bar */}
            <div className="h-[5px] overflow-hidden rounded-full bg-[#F0F0F3]" aria-hidden="true">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: `${pct}%`, background: BAR_COLOR[sort] }}
              />
            </div>

            {/* Primary stat */}
            <div className="text-right">
              <p className="font-['Sora',system-ui,sans-serif] text-[14px] font-bold text-[#0E4D3A]">
                {row[sort]}
              </p>
              <p className="text-[10.5px] text-[#9AA0AC]">{sort}</p>
            </div>

            {/* Calls */}
            <div className="text-right">
              <p className="font-['Sora',system-ui,sans-serif] text-[14px] font-bold text-[#0E4D3A]">{row.calls}</p>
              <p className="text-[10.5px] text-[#9AA0AC]">calls</p>
            </div>

            {/* Overdue */}
            <div className="text-right">
              <p
                className={`font-['Sora',system-ui,sans-serif] text-[14px] font-bold ${
                  row.overdue > 3
                    ? "text-[#B42323]"
                    : row.overdue > 0
                      ? "text-[#9A5B00]"
                      : "text-[#17703F]"
                }`}
              >
                {row.overdue}
              </p>
              <p className="text-[10.5px] text-[#9AA0AC]">overdue</p>
            </div>
          </button>
        );
      })}
    </section>
  );
}
