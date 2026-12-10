import { EmptyState } from "../states";
import { formatNumber } from "./palette";

export type BarItem = { key: string; label: string; count: number };

/**
 * Ranked horizontal bars: every row names itself and shows its number, so no axis or tooltip is needed.
 * The right choice for many categories (leads by status, activity types, loss reasons) and for funnels.
 * Plain HTML, so it prints, scales and reads aloud without a chart library.
 */
export function BarList({ items, empty = "Nothing to show yet.", color }: { items: BarItem[]; empty?: string; /** Overrides the emerald gradient, e.g. for a second list that must be told apart. */ color?: string }) {
  const max = Math.max(0, ...items.map((item) => item.count));
  if (max === 0) return <EmptyState className="py-8" title={empty} />;
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.key} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-sm">
          <span className="truncate text-navy-600" title={item.label}>{item.label}</span>
          <span className="h-2 rounded-full bg-navy-50" aria-hidden="true">
            <span className={`block h-2 rounded-full ${color ? "" : "bg-brand-gradient"}`} style={{ width: `${(item.count / max) * 100}%`, minWidth: item.count ? 6 : 0, ...(color ? { background: color } : {}) }} />
          </span>
          <span className="text-right font-medium tabular-nums text-navy-900">{formatNumber(item.count)}</span>
        </li>
      ))}
    </ul>
  );
}
