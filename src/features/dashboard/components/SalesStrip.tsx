import { IndianRupee, Receipt, Wallet, Hourglass } from "lucide-react";
import type { ReactNode } from "react";
import { compactRupees } from "../format";
import type { SalesTotals } from "../hooks/useSalesTotals";
import { Skeleton } from "@/components/ui";
import { Card } from "./Card";

/** Same size as the real card, so nothing below it moves when the figures arrive. */
export function SalesSkeleton() {
  return (
    <section aria-hidden="true" className="rounded-card border border-white/80 bg-glass p-4 shadow-glass ring-1 ring-navy-900/5 sm:p-5">
      <Skeleton className="h-4 w-16" />
      <Skeleton className="mt-2 h-3.5 w-56 max-w-full" />
      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}><Skeleton className="h-3.5 w-20" /><Skeleton className="mt-2 h-8 w-28" /><Skeleton className="mt-2 h-3.5 w-24" /></div>
        ))}
      </div>
      <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
    </section>
  );
}

function Cell({ icon, label, value, hint, strong }: { icon: ReactNode; label: string; value: string; hint?: ReactNode; strong?: boolean }) {
  return (
    <div className="min-w-0 px-1 py-1 sm:px-5 sm:first:pl-0">
      <p className="flex items-center gap-1.5 text-[13px] font-medium text-navy-500">
        <span aria-hidden="true" className="text-brand-600">{icon}</span>{label}
      </p>
      <p className={`mt-1 truncate font-semibold tabular-nums tracking-[-0.02em] ${strong ? "text-[30px] leading-9 text-brand-700" : "text-[26px] leading-8 text-navy-900"}`}>{value}</p>
      {hint && <div className="mt-0.5 text-[13px] leading-5 text-navy-500">{hint}</div>}
    </div>
  );
}

/**
 * The money line of the dashboard: sold, collected, still owed, and the number of orders in the chosen dates.
 * A thin bar shows how much of what was sold has been collected.
 */
export default function SalesStrip({ totals, rangeLabel }: { totals: SalesTotals; rangeLabel: string }) {
  const share = totals.sold > 0 ? Math.min(100, Math.round((totals.collected / totals.sold) * 100)) : 0;
  return (
    <Card title="Sales" hint={`${rangeLabel}, cancelled orders left out`} action={{ label: "Open sales", href: "/dashboard/sales" }}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 sm:gap-x-0 sm:divide-x sm:divide-navy-100">
        <Cell strong icon={<IndianRupee className="size-3.5" />} label="Sold" value={compactRupees(totals.sold)} hint={`${totals.orders} ${totals.orders === 1 ? "order" : "orders"}`} />
        <Cell icon={<Wallet className="size-3.5" />} label="Collected" value={compactRupees(totals.collected)} hint={totals.sold > 0 ? `${share}% of what was sold` : undefined} />
        <Cell icon={<Hourglass className="size-3.5" />} label="Still owed" value={compactRupees(totals.outstanding)} hint={totals.outstanding > 0 ? "Balance on these orders" : "Everything collected"} />
        <Cell icon={<Receipt className="size-3.5" />} label="Average order" value={totals.orders ? compactRupees(totals.sold / totals.orders) : "₹0"} hint="Sold divided by orders" />
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-navy-100" role="img" aria-label={`${share}% of sales collected`}>
        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${share}%` }} />
      </div>
      {totals.partial && (
        <p className="mt-2 text-[13px] text-warning-600">Based on the latest 500 of {totals.available} sales. Narrow the dates for exact figures.</p>
      )}
    </Card>
  );
}
