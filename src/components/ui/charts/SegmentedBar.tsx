import { EmptyState } from "../states";
import { formatNumber } from "./palette";
import { stageColours } from "./shapes";
import type { BarItem } from "./BarList";

const share = (count: number, total: number) => {
  if (!total || count === 0) return "0%";
  const pct = (count / total) * 100;
  return pct < 1 ? "<1%" : `${Math.round(pct)}%`;
};

/**
 * One slim bar split into the stages, with a legend row under it giving each stage its count and share.
 * It stays readable when one stage holds nearly everything and the rest are tiny, and for any number of stages
 * in any order, which is why it is used for "where do things stand" (leads by status). The numbers are shown as
 * text in the legend, so nothing depends on colour alone.
 */
export function SegmentedBar({ items, empty = "Nothing to show yet.", endIsWon = true }: { items: BarItem[]; empty?: string; /** Paint the last stage navy as the end point. */ endIsWon?: boolean }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return <EmptyState className="py-8" title={empty} />;
  const colours = stageColours(items.length, endIsWon);
  return (
    <div>
      <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={items.map((i) => `${i.label} ${i.count}`).join(", ")}>
        {items.filter((item) => item.count > 0).map((item) => (
          <span
            key={item.key}
            title={`${item.label}: ${formatNumber(item.count)} (${share(item.count, total)})`}
            className="block h-full first:rounded-l-full last:rounded-r-full"
            style={{ flexGrow: item.count, flexBasis: 0, minWidth: 6, background: colours[items.indexOf(item)].background }}
          />
        ))}
      </div>
      <ul className="m-0 mt-4 list-none p-0">
        {items.map((item, i) => (
          <li key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto_3rem] items-center gap-x-3 border-t border-navy-100 py-2.5 text-sm first:border-t-0">
            <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: colours[i].background }} />
            <span className="truncate text-navy-700" title={item.label}>{item.label}</span>
            <span className="text-right font-medium tabular-nums text-navy-900">{formatNumber(item.count)}</span>
            <span className="text-right tabular-nums text-navy-500">{share(item.count, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
