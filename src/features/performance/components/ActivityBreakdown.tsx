"use client";

/** Activity breakdown (horizontal bars) + Call performance (SVG arc meter + mini stats). */

interface ActivityBarsProps {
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

function actColor(type: string): string {
  return ACT_COLOR[type] ?? "#9AA0AC";
}

export function ActivityBars({ items }: ActivityBarsProps) {
  const max = Math.max(0, ...items.map((item) => item.count));
  if (max === 0) {
    return <p className="py-4 text-sm text-[#8A8F9C]">No activity in this period.</p>;
  }
  return (
    <ul className="space-y-2.5" aria-label="Activity breakdown">
      {items.map((item) => (
        <li key={item.type} className="flex items-center gap-3">
          <span className="w-20 shrink-0 text-right text-[11.5px] font-semibold text-[#4B5060]">
            {item.label}
          </span>
          <div className="h-[7px] flex-1 overflow-hidden rounded-full bg-[#F0F0F3]" aria-hidden="true">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${(item.count / max) * 100}%`, background: actColor(item.type) }}
            />
          </div>
          <span className="w-8 shrink-0 text-right font-['Sora',system-ui,sans-serif] text-[11.5px] font-bold text-[#0E4D3A]">
            {item.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface CallMeterProps {
  connectRate: number | null;
  dialled: number;
  connected: number;
  conversions: number;
  overdue: number;
}

export function CallMeter({ connectRate, dialled, connected, conversions, overdue }: CallMeterProps) {
  const pct = connectRate ?? 0;

  // SVG semicircle arc: cx=60, cy=62, r=48
  const cx = 60;
  const cy = 62;
  const r = 48;
  const circumference = Math.PI * r;
  const filled = (pct / 100) * circumference;

  // We draw a semicircle (180 degrees), from left to right across the top.
  // Using stroke-dasharray trick on a path.
  const trackD = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;

  return (
    <div className="flex flex-col items-center">
      {/* Arc meter */}
      <div className="relative" style={{ width: 120, height: 72 }}>
        <svg width="120" height="72" viewBox="0 0 120 72" role="img" aria-label={`Connect rate ${pct}%`}>
          {/* Track */}
          <path
            d={trackD}
            fill="none"
            stroke="#F0F0F3"
            strokeWidth="10"
            strokeLinecap="round"
          />
          {/* Fill */}
          <path
            d={trackD}
            fill="none"
            stroke="#0E7A4F"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
          />
        </svg>
      </div>

      <p className="mt-1 font-['Sora',system-ui,sans-serif] text-[22px] font-bold text-[#0E4D3A]">
        {connectRate !== null ? `${Math.round(pct)}%` : "—"}
      </p>
      <p className="text-[11px] text-[#8A8F9C]">Connect rate · answered / dialled</p>

      {/* Mini stats grid */}
      <div className="mt-4 grid w-full grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#E5E7EA] bg-[#E5E7EA]">
        {[
          { n: dialled, l: "Calls dialled", color: "" },
          { n: connected, l: "Connected", color: "" },
          { n: conversions, l: "Conversions", color: "text-[#17703F]" },
          { n: overdue, l: "Overdue tasks", color: overdue > 0 ? "text-[#B42323]" : "" },
        ].map(({ n, l, color }) => (
          <div key={l} className="bg-white px-4 py-3 text-center">
            <p className={`font-['Sora',system-ui,sans-serif] text-[17px] font-bold text-[#0E4D3A] ${color}`}>
              {n}
            </p>
            <p className="text-[10.5px] text-[#8A8F9C]">{l}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
