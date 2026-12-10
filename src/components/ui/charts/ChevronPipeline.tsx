import { EmptyState } from "../states";
import { formatNumber } from "./palette";
import { stageColours } from "./shapes";
import type { BarItem } from "./BarList";

const MAX_CHEVRONS = 6;

/**
 * Stages as arrows in a row, left to right: the usual way a sales pipeline is drawn. Each shows the stage, how many
 * are in it now and its share of the total. With more than six stages, or on a phone, it becomes a stacked list
 * with the same colours, because arrows that narrow stop being readable.
 */
export function ChevronPipeline({ items, empty = "Nothing to show yet." }: { items: BarItem[]; empty?: string }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return <EmptyState className="py-8" title={empty} />;
  const colours = stageColours(items.length);
  const row = items.length <= MAX_CHEVRONS;
  const share = (count: number) => `${Math.round((count / total) * 100)}%`;
  return (
    <>
      {row && (
        <ol className="m-0 hidden list-none p-0 sm:flex" aria-label="Stages in order">
          {items.map((item, i) => {
            const first = i === 0;
            const last = i === items.length - 1;
            const notch = "14px";
            return (
              <li
                key={item.key}
                title={`${item.label}: ${formatNumber(item.count)} (${share(item.count)})`}
                className={`relative flex h-[76px] min-w-0 flex-1 flex-col justify-center px-6 ${first ? "" : "-ml-2.5"}`}
                style={{
                  background: colours[i].background,
                  color: colours[i].text,
                  clipPath: `polygon(0 0, calc(100% - ${notch}) 0, ${last ? "100% 0, 100% 100%" : "100% 50%"}, calc(100% - ${notch}) 100%, 0 100%${first ? "" : `, ${notch} 50%`})`,
                }}
              >
                <span className="truncate text-[13px] font-medium opacity-90">{item.label}</span>
                <span className="text-xl font-semibold leading-6 tabular-nums">{formatNumber(item.count)}<span className="ml-1.5 text-[12px] font-normal opacity-80">{share(item.count)}</span></span>
              </li>
            );
          })}
        </ol>
      )}
      <ol className={`m-0 list-none space-y-1.5 p-0 ${row ? "sm:hidden" : ""}`} aria-label={row ? undefined : "Stages in order"}>
        {items.map((item, i) => (
          <li key={item.key} className="flex h-11 items-center justify-between gap-3 rounded-control px-3.5 text-sm font-medium" style={{ background: colours[i].background, color: colours[i].text }}>
            <span className="truncate">{item.label}</span>
            <span className="shrink-0 tabular-nums">{formatNumber(item.count)}<span className="ml-1.5 text-[12px] font-normal opacity-80">{share(item.count)}</span></span>
          </li>
        ))}
      </ol>
    </>
  );
}
