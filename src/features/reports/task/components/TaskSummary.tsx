"use client";

/** Task summary: the hero band, then status, task types and (when several people are involved) a per-employee split. */

import ReportHero from "../../components/ReportHero";
import { TASK_STATE_LABEL } from "../query";
import { TASK_STYLE } from "../statusStyle";
import type { TaskGroup, TaskReportSummary, TaskState } from "../types";

const PANEL = "min-w-0 rounded-3xl bg-white p-5 ring-1 ring-[#DCE6E0] sm:p-6";
const H2 = "font-['Sora',system-ui,sans-serif] text-[16px] font-bold text-[#0B3D2E]";
const ORDER: TaskState[] = ["completed", "pending", "overdue"];
const pct = (value: number | null | undefined) => (value == null ? "—" : `${value}%`);

export function TaskHero({ summary, loading }: { summary: TaskReportSummary | null; loading: boolean }) {
  const s = summary;
  return (
    <ReportHero
      description="Follow-up tasks due in this period: how many were done, how many slipped, and how many are still waiting."
      label="Completion rate"
      value={pct(s?.completion_rate)}
      sub="Of the tasks due in this period"
      loading={loading && !s}
      facts={[
        { label: "Done on time", value: pct(s?.on_time_rate) },
        { label: "High priority open", value: String(s?.high_priority_open ?? 0) },
      ]}
      stats={[
        { label: "Tasks", value: String(s?.total ?? 0), sub: "due in this period", dot: "#E7F5EE" },
        { label: "Completed", value: String(s?.completed ?? 0), sub: `${s?.on_time ?? 0} on time · ${s?.late ?? 0} late`, dot: "#4ADE80" },
        { label: "Overdue", value: String(s?.overdue ?? 0), sub: "open and past due", dot: "#FB7185" },
        { label: "Pending", value: String(s?.pending ?? 0), sub: "open, not yet due", dot: "#FBBF24" },
      ]}
    />
  );
}

function GroupBars({ groups, empty }: { groups: TaskGroup[]; empty: string }) {
  if (groups.length === 0) return <p className="mt-5 text-sm text-[#6B7080]">{empty}</p>;
  const max = Math.max(1, ...groups.map((g) => g.total));
  return (
    <ol className="mt-5 space-y-4">
      {groups.slice(0, 8).map((g, i) => (
        <li key={String(g.key)} className="flex min-w-0 items-center gap-3">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-[#0B3D2E] text-white" : "bg-[#E7F5EE] text-[#0E4D3A]"}`}>{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0 truncate font-medium text-[#1A1C21]">{g.label} <span className="font-normal text-[#8A8F9C]">· {pct(g.completion_rate)} done</span></span>
              <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{g.total}</span>
            </div>
            {/* Bar length = this group's share of the busiest one; colours = completed / pending / overdue. */}
            <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[#EEF3F0]" role="img" aria-label={`${g.completed} completed, ${g.pending} pending, ${g.overdue} overdue`}>
              <div className="flex h-full" style={{ width: `${(g.total / max) * 100}%` }}>
                {ORDER.map((state) => (g[state] ? <span key={state} className="h-full" style={{ width: `${(g[state] / g.total) * 100}%`, background: TASK_STYLE[state].bar }} /> : null))}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function TaskSummary({ summary, loading }: { summary: TaskReportSummary | null; loading: boolean }) {
  const s = summary;
  const skeleton = loading && !s;
  const total = s?.total ?? 0;
  const people = s?.by_employee ?? [];

  return (
    <section aria-label="Breakdown" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      <div className={`${PANEL} lg:col-span-3`}>
        <h2 className={H2}>Task status</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">{total} tasks · done, waiting or slipped</p>
        {skeleton ? (
          <div className="mt-5 h-4 animate-pulse rounded-full bg-[#F0F0F3]" />
        ) : total === 0 ? (
          <p className="mt-5 text-sm text-[#6B7080]">No tasks due in this period.</p>
        ) : (
          <>
            <div className="mt-5 flex h-4 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Task status distribution">
              {ORDER.map((state) => (
                <span key={state} style={{ width: `${((s?.[state] ?? 0) / total) * 100}%`, background: TASK_STYLE[state].bar }} className="h-full first:rounded-l-full last:rounded-r-full" />
              ))}
            </div>
            <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ORDER.map((state) => (
                <li key={state} className="flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px]" style={{ background: TASK_STYLE[state].bg }}>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TASK_STYLE[state].bar }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-medium" style={{ color: TASK_STYLE[state].text }}>{TASK_STATE_LABEL[state]}</span>
                  <span className="font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#1A1C21]">{s?.[state] ?? 0}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className={`${PANEL} lg:col-span-2`}>
        <h2 className={H2}>Task types</h2>
        <p className="mt-0.5 text-xs text-[#6B7080]">What the follow-ups are for</p>
        {skeleton ? (
          <div className="mt-5 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-[#F0F0F3]" />)}</div>
        ) : (
          <GroupBars groups={s?.by_type ?? []} empty="No tasks in this period." />
        )}
      </div>

      {people.length > 1 ? (
        <div className={`${PANEL} lg:col-span-5`}>
          <h2 className={H2}>By employee</h2>
          <p className="mt-0.5 text-xs text-[#6B7080]">Who is keeping up with their follow-ups</p>
          <GroupBars groups={people} empty="No tasks in this period." />
        </div>
      ) : null}
    </section>
  );
}
