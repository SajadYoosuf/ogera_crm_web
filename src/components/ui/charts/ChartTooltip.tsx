import { formatNumber } from "./palette";

type Item = { name?: string | number; value?: unknown; color?: string };

/** The hover card for every chart: same surface as Card, a coloured key per row, tabular numbers. */
export function ChartTooltip({ active, payload, label, format = formatNumber }: { active?: boolean; payload?: ReadonlyArray<Item>; label?: string | number; format?: (value: number) => string }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-32 rounded-control border border-navy-200 bg-white px-3 py-2 text-[13px] shadow-md">
      {label !== undefined && <p className="mb-1 font-medium text-navy-900">{label}</p>}
      <ul className="space-y-0.5">
        {payload.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-[2px]" style={{ background: item.color }} />
            <span className="text-navy-600">{item.name}</span>
            <span className="ml-auto pl-3 font-medium tabular-nums text-navy-900">{typeof item.value === "number" ? format(item.value) : String(item.value ?? "")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
