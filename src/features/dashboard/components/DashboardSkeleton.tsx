import { Skeleton } from "@/components/ui";
import { COLUMNS } from "./Card";
import { SalesSkeleton } from "./SalesStrip";

/** A glass card with a title and `rows` list rows, shaped like the real cards. */
function CardSkeleton({ rows, chart = false }: { rows: number; chart?: boolean }) {
  return (
    <div className="rounded-card border border-white/80 bg-glass p-4 shadow-glass ring-1 ring-navy-900/5 sm:p-5">
      <Skeleton className="h-4 w-44 max-w-full" />
      <Skeleton className="mt-2 h-3.5 w-64 max-w-full" />
      {chart ? <Skeleton className="mt-5 h-44 w-full" /> : (
        <div className="mt-5 space-y-4">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
              <Skeleton className="hidden h-9 w-24 sm:block" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TileSkeletons({ count }: { count: number }) {
  const columns = count === 6 ? "grid-cols-2 md:grid-cols-3 2xl:grid-cols-6" : "grid-cols-2 lg:grid-cols-4";
  return (
    <div className={`grid gap-2.5 sm:gap-3 ${columns}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-card border border-white/80 bg-glass p-3.5 shadow-glass ring-1 ring-navy-900/5 sm:p-4">
          <div className="flex items-start justify-between gap-2"><Skeleton className="h-3.5 w-20" /><Skeleton className="size-9 rounded-[10px]" /></div>
          <Skeleton className="mt-3 h-8 w-16" />
          <Skeleton className="mt-2 h-3.5 w-28 max-w-full" />
        </div>
      ))}
    </div>
  );
}

/**
 * What the dashboard looks like before its numbers arrive: the same tiles and cards, in the same places and sizes,
 * as grey placeholders. Admin and manager get the longer layout (sales card, charts); everyone else the short one.
 */
export default function DashboardSkeleton({ head }: { head: boolean }) {
  return (
    <div role="status" aria-label="Loading the dashboard" className="space-y-4">
      <TileSkeletons count={head ? 6 : 4} />
      {head && <SalesSkeleton />}
      <div className={COLUMNS}>
        <CardSkeleton rows={4} />
        <CardSkeleton rows={3} />
        {head && <CardSkeleton rows={0} chart />}
        <CardSkeleton rows={4} />
      </div>
    </div>
  );
}
