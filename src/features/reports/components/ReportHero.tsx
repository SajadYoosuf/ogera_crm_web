"use client";

/**
 * The summary card at the top of a report: one headline figure and the four numbers that explain it.
 * Shared by the Lead and Sales reports so both read as one family.
 */

export type HeroStat = { label: string; value: string; sub: string; dot: string };

type Props = {
  description: string;
  label: string;
  value: string;
  sub?: string | null;
  /** Small facts under the headline figure (for example quoted value and pipeline). */
  facts?: { label: string; value: string }[];
  stats: HeroStat[];
  loading: boolean;
};



export default function ReportHero({ description, label, value, sub, facts, stats, loading }: Props) {
  return (
    <section aria-label="Report summary" className="mx-auto w-full min-w-0 max-w-[1400px] shrink-0 px-4 pt-3 sm:px-7">
      <div className="relative overflow-hidden rounded-card border border-navy-200 bg-white shadow-card before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-brand-gradient">
        <div className="px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
          <p className="max-w-xl text-sm leading-relaxed text-navy-500">{description}</p>

          <div className="mt-4 flex min-w-0 flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-brand-700">{label}</p>
              {loading ? (
                <div className="mt-2 h-12 w-40 animate-pulse rounded-control bg-navy-100" />
              ) : (
                <p className="mt-1 break-words text-[36px] font-semibold leading-[1.05] tracking-[-0.03em] text-navy-900 tabular-nums sm:text-[48px]">{value}</p>
              )}
              {sub ? <p className="mt-1.5 text-[13px] text-navy-500">{sub}</p> : null}
            </div>

            {facts && facts.length > 0 ? (
              <dl className="flex min-w-0 flex-wrap gap-x-8 gap-y-3 lg:justify-end">
                {facts.map((fact) => (
                  <div key={fact.label} className="min-w-0">
                    <dt className="text-xs text-navy-500">{fact.label}</dt>
                    <dd className="mt-0.5 truncate text-lg font-semibold text-navy-900 tabular-nums">{loading ? "…" : fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-px border-t border-navy-100 bg-navy-100 sm:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.label} className="min-w-0 bg-navy-50/60 px-4 py-3.5 sm:px-6 sm:py-4">
              <p className="flex items-center gap-2 text-xs font-medium text-navy-600">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: stat.dot }} aria-hidden="true" />
                {stat.label}
              </p>
              {loading ? (
                <div className="mt-2 h-7 w-14 animate-pulse rounded bg-navy-100" />
              ) : (
                <p className="mt-1 truncate text-[24px] font-semibold leading-none tracking-[-0.02em] text-navy-900 tabular-nums sm:text-[26px]">{stat.value}</p>
              )}
              <p className="mt-1.5 min-h-4 truncate text-[11.5px] text-navy-500">{loading ? "" : stat.sub}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
