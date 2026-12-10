import type { ChartSeries } from "./palette";
import { seriesColor } from "./palette";

export function ChartLegend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-navy-600">
      {series.map((s, index) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: seriesColor(s, index) }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/** The same numbers as a table, for screen readers. */
export function ChartTable({ title, series, points }: { title: string; series: ChartSeries[]; points: Array<{ label: string; values: Record<string, number> }> }) {
  return (
    <table className="sr-only">
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          {series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {points.map((point) => (
          <tr key={point.label}>
            <th scope="row">{point.label}</th>
            {series.map((s) => <td key={s.key}>{point.values[s.key] ?? 0}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
