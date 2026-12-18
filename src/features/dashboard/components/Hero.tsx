"use client";

import type { DashboardSummary } from "../api/dashboard";
import Filters, { type FiltersProps } from "./Filters";

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

/** One sentence on what needs doing first, so the landing page opens with meaning rather than a title. */
function headline(data: DashboardSummary | null | undefined): string {
  if (!data) return "Loading your numbers.";
  const { overdue, today } = data.followups;
  if (overdue > 0) return `${overdue} overdue ${overdue === 1 ? "follow-up needs" : "follow-ups need"} attention, and ${today} ${today === 1 ? "is" : "are"} due today.`;
  if (today > 0) return `${today} ${today === 1 ? "follow-up is" : "follow-ups are"} due today.`;
  return "Nothing is overdue. Your follow-ups are up to date.";
}

/**
 * The top of the dashboard: an emerald panel with the greeting, the one thing to act on first, and the
 * filters in a frosted bar. The rings and the sheen at the top are decoration only and hidden from readers.
 */
export default function Hero({ name, subtitle, ...filters }: { name: string; subtitle: string } & FiltersProps) {
  const first = name.trim().split(/\s+/)[0] || "there";
  return (
    <section aria-label="Overview" className="relative isolate overflow-hidden rounded-[1.5rem] bg-[linear-gradient(125deg,#139a63_0%,#0c6a47_46%,#07402d_100%)] p-4 text-white shadow-[inset_0_1px_0_rgb(255_255_255/25%),0_18px_40px_-18px_rgb(7_64_45/70%)] sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute -right-20 -top-32 size-80 rounded-full bg-white/10" />
        <span className="absolute -right-2 top-6 size-44 rounded-full border border-white/20" />
        <span className="absolute right-40 -bottom-24 size-60 rounded-full bg-black/10 blur-2xl" />
        <span className="absolute inset-x-0 top-0 h-1/2 bg-linear-to-b from-white/12 to-transparent" />
      </div>
      <div className="max-w-2xl">
        <p className="text-[13px] font-medium text-white/75">{subtitle}</p>
        <h2 className="mt-0.5 text-2xl font-semibold tracking-[-0.025em] sm:text-[28px] sm:leading-9" suppressHydrationWarning>
          {greeting()}, {first}
        </h2>
        <p className="mt-1 text-[15px] leading-6 text-white/85">{headline(filters.data)}</p>
      </div>
      <div className="mt-4 rounded-2xl bg-white/90 p-2.5 text-navy-900 shadow-[inset_0_1px_0_#fff,0_8px_24px_-10px_rgb(0_0_0/35%)] backdrop-blur-md sm:mt-5 sm:p-3">
        <Filters {...filters} />
      </div>
    </section>
  );
}
