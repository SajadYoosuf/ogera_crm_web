"use client";

/** The tasks: cards on phones, a table from md up. */

import { avatarTint } from "@/lib/shared/avatar";
import { initials } from "@/lib/shared/format";
import { formatDateTime } from "../../format";
import { TASK_STATE_LABEL } from "../query";
import { partyLabel, stateNote, timingText } from "../format";
import { PRIORITY_STYLE, TASK_STYLE } from "../statusStyle";
import type { TaskReportRow } from "../types";

function StatusBadge({ row }: { row: TaskReportRow }) {
  const style = TASK_STYLE[row.status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-semibold" style={{ background: style.bg, color: style.text }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: style.bar }} aria-hidden="true" />
      {TASK_STATE_LABEL[row.status]}
    </span>
  );
}

function Priority({ value }: { value: TaskReportRow["priority"] }) {
  if (value === "none") return <span className="text-[#C2C6CE]">—</span>;
  const style = PRIORITY_STYLE[value];
  return <span className="inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ background: style.bg, color: style.text }}>{style.label}</span>;
}

function Assignee({ name }: { name: string | null }) {
  if (!name) return <span className="text-[#9AA0AC]">Unassigned</span>;
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarTint(name)}`} aria-hidden="true">{initials(name)}</span>
      <span className="truncate">{name}</span>
    </span>
  );
}

const Dash = () => <span className="text-[#C2C6CE]">—</span>;
const CHIP = "inline-block rounded-lg bg-[#0B3D2E] px-2 py-0.5 text-[11.5px] font-semibold tracking-tight text-[#CFF0DE]";

function MobileCard({ row, now }: { row: TaskReportRow; now: Date }) {
  const note = stateNote(row, now);
  const timing = timingText(row);
  return (
    <li className="relative overflow-hidden rounded-3xl bg-white p-4 pl-5 ring-1 ring-[#DCE6E0]">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: TASK_STYLE[row.status].bar }} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className={CHIP}>{row.type_label}</span>
        <StatusBadge row={row} />
      </div>
      <p className="mt-3 break-words text-[15px] font-semibold text-[#1A1C21]">{row.title}</p>
      <p className="mt-0.5 break-words text-xs text-[#6B7080]">{row.party_name} · {partyLabel(row.party_type)}</p>
      <div className="mt-3 text-[13px] text-[#3A3E4A]"><Assignee name={row.assigned_name} /></div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-[#EEF0F2] pt-3 text-xs">
        <div className="min-w-0"><dt className="text-[#8A8F9C]">Due</dt><dd className="mt-0.5 font-medium text-[#1A1C21]">{formatDateTime(row.due_at, now)}</dd></div>
        <div className="min-w-0"><dt className="text-[#8A8F9C]">Priority</dt><dd className="mt-0.5"><Priority value={row.priority} /></dd></div>
        {note ? <div className="col-span-2 min-w-0"><dt className="sr-only">Progress</dt><dd className={`font-medium ${row.status === "overdue" ? "text-[#B4233F]" : "text-[#3A3E4A]"}`}>{note}{timing ? ` · ${timing}` : ""}</dd></div> : null}
      </dl>
    </li>
  );
}

const TH = "whitespace-nowrap px-3 py-3.5 text-left text-xs font-semibold text-[#0B3D2E] first:pl-5 last:pr-5";
const TD = "px-3 py-3.5 align-top text-[13px] text-[#3A3E4A] first:pl-5 last:pr-5";

export default function TaskTable({ rows, loading }: { rows: TaskReportRow[]; loading: boolean }) {
  const now = new Date();
  return (
    <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => <MobileCard key={row.id} row={row} now={now} />)}
      </ul>

      <div className="hidden overflow-x-auto rounded-3xl bg-white ring-1 ring-[#DCE6E0] md:block">
        <table className="w-full min-w-[1020px] border-collapse">
          <caption className="sr-only">Task report</caption>
          <thead className="bg-[#EEF6F1]">
            <tr className="border-b border-[#DCE6E0]">
              <th scope="col" className={TH}>Task</th>
              <th scope="col" className={TH}>About</th>
              <th scope="col" className={TH}>Assigned to</th>
              <th scope="col" className={TH}>Priority</th>
              <th scope="col" className={TH}>Due</th>
              <th scope="col" className={TH}>Status</th>
              <th scope="col" className={TH}>Completed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const timing = timingText(row);
              return (
                <tr key={row.id} className="border-b border-[#EEF1EF] transition-colors last:border-0 hover:bg-[#F4FBF7]">
                  <td className={`${TD} max-w-[240px]`}>
                    <span className={CHIP}>{row.type_label}</span>
                    <p className="mt-1.5 truncate font-semibold text-[#1A1C21]" title={row.title}>{row.title}</p>
                  </td>
                  <td className={`${TD} max-w-[210px]`}>
                    <p className="truncate font-medium text-[#1A1C21]" title={row.party_name}>{row.party_name}</p>
                    <p className="text-xs text-[#8A8F9C]">{partyLabel(row.party_type)}</p>
                  </td>
                  <td className={`${TD} max-w-[170px]`}><Assignee name={row.assigned_name} /></td>
                  <td className={TD}><Priority value={row.priority} /></td>
                  <td className={`${TD} whitespace-nowrap`}>
                    {row.due_at ? formatDateTime(row.due_at, now) : <span className="text-[#9AA0AC]">No due time</span>}
                    {row.status === "overdue" ? <p className="mt-0.5 text-xs font-semibold text-[#B4233F]">{stateNote(row, now)}</p> : null}
                  </td>
                  <td className={TD}><StatusBadge row={row} /></td>
                  <td className={`${TD} whitespace-nowrap`}>
                    {row.completed_at ? formatDateTime(row.completed_at, now) : <Dash />}
                    {timing ? <p className={`mt-0.5 text-xs font-semibold ${row.timing === "late" ? "text-[#9A5B05]" : "text-[#157A44]"}`}>{timing}</p> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
