"use client";

/**
 * The person picked in the leaderboard, summed up at the top of the page: who they are, what needs attention,
 * and each figure against their peers. Built from the ranking rows, so it needs no extra request.
 */

import Link from "next/link";
import { useEffect, useRef } from "react";
import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import type { EmployeeRow } from "../api/types";

type Metric = { key: "converted" | "calls" | "activities" | "followups_completed" | "overdue" | "open_leads"; label: string; better: "more" | "less" | null };

const METRICS: Metric[] = [
  { key: "converted", label: "Conversions", better: "more" },
  { key: "calls", label: "Calls", better: "more" },
  { key: "activities", label: "Activities", better: "more" },
  { key: "followups_completed", label: "Follow-ups done", better: "more" },
  { key: "overdue", label: "Overdue follow-ups", better: "less" },
  // A large book of leads is neither good nor bad by itself, so it is not coloured.
  { key: "open_leads", label: "Open leads", better: null },
];

const round = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Compared with people in the same role; when there is nobody else in it, with everyone ranked. */
function peersOf(row: EmployeeRow, rows: EmployeeRow[]) {
  const sameRole = rows.filter((r) => r.role === row.role);
  return sameRole.length > 1 ? { rows: sameRole, label: `${row.role_name} average` } : { rows, label: "Team average" };
}

/** The things a manager would act on first, worst first. */
function findings(row: EmployeeRow, rows: EmployeeRow[]): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [];
  if (row.overdue > 0) out.push({ text: `${plural(row.overdue, "follow-up")} overdue. Clear or reassign these first.`, good: false });
  if (row.activities === 0) out.push({ text: "No activity logged in this period.", good: false });
  if (row.converted === 0 && row.open_leads > 0) out.push({ text: `No conversions yet, with ${plural(row.open_leads, "open lead")} to work.`, good: false });
  const top = Math.max(...rows.map((r) => r.converted));
  if (row.converted > 0 && row.converted === top) out.push({ text: "Top for conversions in this period.", good: true });
  if (out.length === 0) out.push({ text: "Nothing urgent: no overdue follow-ups and work is being logged.", good: true });
  return out;
}

function Skeleton() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading this person">
      <div className="flex items-center gap-4">
        <div className="h-16 w-16 shrink-0 rounded-full bg-[#F0F3F1]" />
        <div className="min-w-0 flex-1 space-y-2"><div className="h-6 w-2/5 rounded-lg bg-[#F0F3F1]" /><div className="h-4 w-1/4 rounded-lg bg-[#F0F3F1]" /></div>
      </div>
      <div className="mt-4 h-10 rounded-2xl bg-[#F0F3F1]" />
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {METRICS.map((m) => <div key={m.key} className="h-28 rounded-2xl bg-[#F0F3F1]" />)}
      </div>
    </div>
  );
}

interface Props {
  employeeId: number;
  rows: EmployeeRow[];
  loading: boolean;
  periodLabel: string;
  profileHref: string;
  onClear: () => void;
}

export default function PersonFocus({ employeeId, rows, loading, periodLabel, profileHref, onClear }: Props) {
  const ref = useRef<HTMLElement>(null);
  const row = rows.find((r) => r.employee_id === employeeId);

  // The tap happens far down the page; bring the answer to the person who asked.
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }, [employeeId]);

  const peers = row ? peersOf(row, rows) : null;

  return (
    <section ref={ref} tabIndex={-1} aria-label="Selected person" className="min-w-0 scroll-mt-32 rounded-[20px] border-2 border-[#0E7A4F] bg-white p-4 outline-none sm:scroll-mt-24 sm:p-6">
      {loading || !row || !peers ? <Skeleton /> : (
        <>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3">
            <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-xl font-bold ${avatarTint(row.name)}`} aria-hidden="true">{initials(row.name)}</span>
            <div className="min-w-0 flex-1 basis-[200px]">
              <h2 className="break-words font-['Sora',system-ui,sans-serif] text-[22px] font-bold leading-tight text-[#1A1C21] sm:text-[28px]">{row.name}</h2>
              <p className="mt-1 text-[14px] text-[#6B7080]">{row.role_name}{periodLabel ? `, ${periodLabel}` : ""}</p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Link href={profileHref} className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-[#0E7A4F] px-5 text-[14px] font-semibold text-white hover:bg-[#0E4D3A] sm:flex-none">See full profile</Link>
              <button type="button" onClick={onClear} className="min-h-11 flex-1 whitespace-nowrap rounded-full border border-[#DEE1E5] bg-white px-5 text-[14px] font-semibold text-[#0E4D3A] hover:bg-[#F4FBF7] sm:flex-none">Show whole team</button>
            </div>
          </div>

          <ul className="mt-4 flex flex-col gap-2 md:flex-row md:flex-wrap" aria-label="What needs attention">
            {findings(row, rows).map((f) => (
              <li key={f.text} className={`rounded-2xl px-4 py-2.5 text-[14px] font-medium ${f.good ? "bg-[#E7F5EE] text-[#0B5C3B]" : "bg-[#FDECEC] text-[#9B1C1C]"}`}>{f.text}</li>
            ))}
          </ul>

          <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {METRICS.map((m) => {
              const value = row[m.key];
              const average = peers.rows.reduce((sum, r) => sum + r[m.key], 0) / peers.rows.length;
              const diff = value - average;
              const word = Math.abs(diff) < 0.05 ? "Same as" : diff > 0 ? "Above" : "Below";
              const good = m.better === null || word === "Same as" ? null : (diff > 0) === (m.better === "more");
              return (
                <div key={m.key} className="min-w-0 rounded-2xl bg-[#F6F8F7] p-3.5">
                  <dt className="text-[13px] font-medium text-[#5F6672]">{m.label}</dt>
                  <dd className="mt-1">
                    <span className="block font-['Sora',system-ui,sans-serif] text-[32px] font-bold leading-none tabular-nums text-[#1A1C21]">{value}</span>
                    <span className={`mt-2 block text-[12px] font-semibold ${good === null ? "text-[#5F6672]" : good ? "text-[#0E7A4F]" : "text-[#B42323]"}`}>{word} average of {round(average)}</span>
                  </dd>
                </div>
              );
            })}
          </dl>

          <p className="mt-3 text-[12px] text-[#6B7080]">Compared with the {peers.label.toLowerCase()} ({peers.rows.length} people). The cards and charts below show only {row.name}.</p>
        </>
      )}
    </section>
  );
}
