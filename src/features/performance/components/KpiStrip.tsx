"use client";

/** 4-cell KPI strip with loading skeleton and delta indicators. */

type DeltaDirection = "up" | "down" | "neutral";

interface KpiCellProps {
  label: string;
  value: string | number;
  delta?: { text: string; direction: DeltaDirection };
  sub?: string;
  accentColor: string;
  loading?: boolean;
}

export function KpiCell({ label, value, delta, sub, accentColor, loading }: KpiCellProps) {
  if (loading) {
    return (
      <div className="relative overflow-hidden bg-white px-5 py-4">
        <div
          className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-[2px]"
          style={{ background: accentColor }}
          aria-hidden="true"
        />
        <div className="animate-pulse space-y-2">
          <div className="h-3 w-24 rounded bg-[#F0F0F3]" />
          <div className="h-7 w-16 rounded bg-[#F0F0F3]" />
          <div className="h-3 w-20 rounded bg-[#F0F0F3]" />
        </div>
      </div>
    );
  }

  const deltaColor =
    delta?.direction === "up"
      ? "text-[#17703F]"
      : delta?.direction === "down"
        ? "text-[#B42323]"
        : "text-[#8A8F9C]";
  const arrow = delta?.direction === "up" ? "↑" : delta?.direction === "down" ? "↓" : "";

  return (
    <div className="relative overflow-hidden bg-white px-5 py-4">
      <div
        className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-[2px]"
        style={{ background: accentColor }}
        aria-hidden="true"
      />
      <p className="mb-1.5 text-[11px] font-medium leading-4 text-[#8A8F9C]">{label}</p>
      <p className="font-['Sora',system-ui,sans-serif] text-[26px] font-bold leading-none tracking-[-0.5px] text-[#0E4D3A]">
        {value}
      </p>
      {(delta || sub) && (
        <div className="mt-1.5 flex items-baseline gap-2">
          {delta && (
            <span className={`text-[11px] font-semibold ${deltaColor}`}>
              {arrow} {delta.text}
            </span>
          )}
          {sub && <span className="text-[11px] text-[#9AA0AC]">{sub}</span>}
        </div>
      )}
    </div>
  );
}

interface KpiStripProps {
  cells: Omit<KpiCellProps, "loading">[];
  loading: boolean;
}

export function KpiStrip({ cells, loading }: KpiStripProps) {
  return (
    <div
      className="mb-5 grid gap-px overflow-hidden rounded-xl border border-[#E5E7EA] bg-[#E5E7EA]"
      style={{ gridTemplateColumns: `repeat(${cells.length}, 1fr)` }}
    >
      {cells.map((cell) => (
        <KpiCell key={cell.label} {...cell} loading={loading} />
      ))}
    </div>
  );
}
