"use client";

/** A tick-mark gauge: a half circle of short strokes that fill from the left as the percentage grows. */

const TICKS = 44;

export default function Gauge({ percent, caption, foot }: { percent: number | null; caption: string; foot?: string }) {
  const value = Math.max(0, Math.min(100, percent ?? 0));
  const lit = Math.round((value / 100) * TICKS);
  const cx = 120;
  const cy = 118;
  return (
    <div className="flex flex-1 flex-col items-center justify-center">
      <div className="relative w-full max-w-[300px]">
        <svg viewBox="0 0 240 132" className="w-full" role="img" aria-label={`${caption}: ${percent === null ? "not available" : `${Math.round(value)}%`}`}>
          {Array.from({ length: TICKS }, (_, i) => {
            const angle = Math.PI - (i / (TICKS - 1)) * Math.PI;
            const long = i % 4 === 0;
            const r1 = long ? 84 : 90;
            const r2 = 106;
            const on = i < lit;
            // Lit ticks deepen from light to full green as the gauge fills.
            const opacity = on ? 0.35 + 0.65 * (i / Math.max(1, lit - 1)) : 1;
            return (
              <line
                key={i}
                x1={cx + Math.cos(angle) * r1}
                y1={cy - Math.sin(angle) * r1}
                x2={cx + Math.cos(angle) * r2}
                y2={cy - Math.sin(angle) * r2}
                stroke={on ? "#0E7A4F" : "#E3E9E6"}
                strokeOpacity={opacity}
                strokeWidth={long ? 3.2 : 2.4}
                strokeLinecap="round"
              />
            );
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="font-['Sora',system-ui,sans-serif] text-[34px] font-bold leading-none tabular-nums text-[#1A1C21]">{percent === null ? "—" : `${Math.round(value)}%`}</span>
          <span className="mt-1.5 text-xs text-[#8A8F9C]">{caption}</span>
        </div>
      </div>
      {foot ? <p className="mt-3 rounded-full bg-[#F4F8F6] px-3 py-1.5 text-xs font-medium text-[#3A3E4A]">{foot}</p> : null}
    </div>
  );
}
