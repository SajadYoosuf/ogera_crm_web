/** Leads by current status as columns: the way forward on one side, the ways out on the other, on one shared scale. */

import type { PerformanceData } from "../api/types";

type Stage = PerformanceData["business"]["funnel"][number];

/** Statuses that end a lead without a sale. A status a business added itself is treated as still in play. */
const ENDED = new Set(["lost", "lost_lead", "junk", "junk_lead", "not_qualified", "not_interested"]);

const FORWARD = ["#74B796", "#56A67E", "#3F8A66", "#2F6E51", "#0E4D3A"];
const DROPPED = "#C98A6B";

function Columns({ title, stages, max, total, color }: { title: string; stages: Stage[]; max: number; total: number; color: (i: number) => string }) {
  if (stages.length === 0) return null;
  return (
    // Width follows the number of columns, so both groups draw columns of the same size.
    <div className="min-w-0" style={{ flex: `${stages.length} 1 0%` }}>
      <p className="mb-3 text-xs font-semibold text-[#6B7080]">{title}</p>
      <ul aria-label={title} className="flex min-w-0 items-stretch gap-1.5 overflow-x-auto sm:gap-3">
        {stages.map((stage, i) => {
          const share = total ? Math.round((stage.count / total) * 100) : 0;
          return (
            <li key={stage.slug} className="flex min-w-[2.75rem] flex-1 flex-col items-center">
              <span className="font-['Sora',system-ui,sans-serif] text-[12px] font-bold tabular-nums text-[#1A1C21] sm:text-[14px]">{stage.count.toLocaleString("en-IN")}</span>
              <span className="mb-1.5 text-[11px] tabular-nums text-[#8A8F9C]">{share}%</span>
              <span aria-hidden="true" className="flex h-44 w-full items-end justify-center border-b border-[#DEE1E5] sm:h-56">
                <span className="perf-rise block w-full max-w-14 rounded-t-lg" style={{ height: stage.count ? `${Math.max(2, (stage.count / max) * 100)}%` : 0, background: color(i), animationDelay: `${i * 60}ms` }} />
              </span>
              <span className="mt-2 line-clamp-3 w-full text-center text-[10.5px] font-medium leading-tight break-words text-[#3A3E4A] sm:text-xs" title={stage.name}>{stage.name}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function LeadFunnel({ funnel }: { funnel: Stage[] }) {
  if (funnel.length === 0) return <p className="py-4 text-sm text-[#6B7080]">No lead data for this period.</p>;
  const max = Math.max(1, ...funnel.map((s) => s.count));
  const total = funnel.reduce((sum, s) => sum + s.count, 0);
  const forward = funnel.filter((s) => !ENDED.has(s.slug));
  const dropped = funnel.filter((s) => ENDED.has(s.slug));
  return (
    <div role="group" aria-label="Lead funnel" className="flex min-w-0 flex-col gap-6 lg:flex-row lg:gap-8">
      <Columns title="In the pipeline and won" stages={forward} max={max} total={total} color={(i) => FORWARD[Math.min(i, FORWARD.length - 1)]} />
      <Columns title="Closed without a sale" stages={dropped} max={max} total={total} color={() => DROPPED} />
    </div>
  );
}
