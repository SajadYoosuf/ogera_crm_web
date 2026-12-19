"use client";

/** Activity breakdown: a donut with a legend. */

interface ActivityProps {
  items: { type: string; label: string; count: number }[];
}

const ACT_COLOR: Record<string, string> = {
  call: "#1565D8",
  field_visit: "#B45309",
  whatsapp: "#0E7A4F",
  note: "#5B3FD6",
  email: "#0891B2",
  meeting: "#9AA0AC",
};
const FALLBACK = ["#E11D48", "#0D9488", "#CA8A04", "#7C3AED", "#64748B"];
const colorOf = (type: string, index: number) => ACT_COLOR[type] ?? FALLBACK[index % FALLBACK.length];

export function ActivityBars({ items }: ActivityProps) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return <p className="py-4 text-sm text-[#6B7080]">No activity in this period.</p>;

  // A circle of circumference 100: each slice is a dash whose length is its percentage.
  const slices = items.filter((item) => item.count > 0);
  const starts = slices.map((_, i) => slices.slice(0, i).reduce((sum, item) => sum + (item.count / total) * 100, 0));
  return (
    <div className="flex min-w-0 flex-col items-center gap-5">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label={`${total} activities`}>
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#EEF3F0" strokeWidth="5" />
          {slices.map((item, index) => {
            const pct = (item.count / total) * 100;
            const gap = slices.length > 1 ? Math.min(1.2, pct / 3) : 0;
            return (
              <circle
                key={item.type}
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke={colorOf(item.type, items.indexOf(item))}
                strokeWidth="5"
                strokeDasharray={`${Math.max(0, pct - gap)} ${100 - Math.max(0, pct - gap)}`}
                strokeDashoffset={-starts[index]}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-['Sora',system-ui,sans-serif] text-[28px] font-bold leading-none tabular-nums text-[#0B3D2E]">{total}</span>
          <span className="mt-1 text-xs text-[#6B7080]">activities</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2.5" aria-label="Activity breakdown">
        {items.map((item, i) => (
          <li key={item.type} className="flex min-w-0 items-center gap-3 text-[13px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(item.type, i) }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate font-medium text-[#1A1C21]">{item.label}</span>
            <span className="shrink-0 text-xs tabular-nums text-[#8A8F9C]">{Math.round((item.count / total) * 100)}%</span>
            <span className="w-9 shrink-0 text-right font-['Sora',system-ui,sans-serif] font-bold tabular-nums text-[#0B3D2E]">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
