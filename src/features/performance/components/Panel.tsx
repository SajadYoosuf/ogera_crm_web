"use client";

/** The white rounded card every Performance block sits in: a title, an optional hint and action, then the content. */

import type { ReactNode } from "react";

export default function Panel({
  title,
  hint,
  loading,
  action,
  className = "",
  children,
}: {
  title: string;
  hint?: string;
  loading?: boolean;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col rounded-[20px] border border-[#E6EBE8] bg-white p-5 ${className}`}>
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="font-['Sora',system-ui,sans-serif] text-[15px] font-semibold text-[#1A1C21]">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs text-[#8A8F9C]">{hint}</p> : null}
        </div>
        {action}
      </header>
      <div className="mt-4 flex min-w-0 flex-1 flex-col">
        {loading ? (
          <div className="animate-pulse space-y-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-5 rounded-lg bg-[#F0F3F1]" style={{ width: `${95 - i * 12}%` }} />)}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}
