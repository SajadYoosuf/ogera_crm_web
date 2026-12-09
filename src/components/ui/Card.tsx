import type { ReactNode } from "react";
import { cn } from "./cn";

/** The one raised surface. Hairline border plus a tight shadow; use it for a group of related content, not around every block. */
export function Card({ padded = true, className, children }: { padded?: boolean; className?: string; children: ReactNode }) {
  return <section className={cn("rounded-card border border-navy-200/80 bg-white shadow-xs", padded && "p-4 sm:p-5", className)}>{children}</section>;
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold leading-6 tracking-[-0.006em] text-navy-900">{title}</h3>
        {description && <p className="text-sm leading-5 text-navy-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
