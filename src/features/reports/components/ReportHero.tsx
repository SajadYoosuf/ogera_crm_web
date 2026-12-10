"use client";

/**
 * The dark band at the top of a report: one headline figure and the four numbers that explain it.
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
    <section aria-label="Report summary" className="relative isolate shrink-0 overflow-hidden bg-[#0B3D2E] text-white">
      {/* Soft rings and a fine grid: depth without gradients or shadows. */}
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-32 -z-10 h-[420px] w-[420px] rounded-full border border-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-16 -z-10 h-[260px] w-[260px] rounded-full border border-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute right-16 top-8 -z-10 h-24 w-24 rounded-full bg-[#9ED8B8]/10" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
        style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "32px 32px" }}
      />

      <div className="mx-auto w-full min-w-0 max-w-[1400px] px-4 pb-16 pt-6 sm:px-7 sm:pb-20 sm:pt-8">
        <p className="max-w-xl text-[13.5px] leading-relaxed text-white/70">{description}</p>

        <div className="mt-5 flex min-w-0 flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#9ED8B8]">{label}</p>
            {loading ? (
              <div className="mt-2 h-14 w-48 animate-pulse rounded-xl bg-white/15" />
            ) : (
              <p className="mt-1 break-words font-['Sora',system-ui,sans-serif] text-[40px] font-bold leading-[1.05] tracking-[-0.03em] tabular-nums sm:text-[60px]">{value}</p>
            )}
            {sub ? <p className="mt-2 text-[13px] text-white/65">{sub}</p> : null}
          </div>

          {facts && facts.length > 0 ? (
            <dl className="flex min-w-0 flex-wrap gap-x-8 gap-y-3 lg:justify-end">
              {facts.map((fact) => (
                <div key={fact.label} className="min-w-0">
                  <dt className="text-xs text-white/60">{fact.label}</dt>
                  <dd className="mt-0.5 truncate font-['Sora',system-ui,sans-serif] text-[18px] font-semibold tabular-nums">{loading ? "…" : fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <ul className="mt-7 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-white/15 sm:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.label} className="min-w-0 bg-[#0B3D2E] px-4 py-3.5 sm:px-5 sm:py-4">
              <p className="flex items-center gap-2 text-xs font-medium text-white/70">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: stat.dot }} aria-hidden="true" />
                {stat.label}
              </p>
              {loading ? (
                <div className="mt-2 h-7 w-14 animate-pulse rounded bg-white/15" />
              ) : (
                <p className="mt-1 truncate font-['Sora',system-ui,sans-serif] text-[24px] font-bold leading-none tracking-[-0.02em] tabular-nums sm:text-[28px]">{stat.value}</p>
              )}
              <p className="mt-1.5 min-h-4 truncate text-[11.5px] text-white/55">{loading ? "" : stat.sub}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
