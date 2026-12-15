"use client";

/**
 * ContactSummaryCard — who the quote is for, at the top of the quote form
 * so the person creating it always sees it.
 */

import { initialsOf } from "@/components/ui";

type Props = {
  name: string;
  phone?: string | null;
  district?: string | null;
  address?: string | null;
  branchName?: string | null;
  typeLabel?: string | null;
  /** Shown on the right, e.g. "Change contact". Omit for a read-only card. */
  action?: React.ReactNode;
};

export function ContactSummaryCard({ name, phone, district, address, branchName, typeLabel, action }: Props) {
  const details = [phone, branchName, district, address].filter(Boolean) as string[];
  return (
    <section aria-label="Customer" className="flex flex-wrap items-center gap-3 rounded-card border border-navy-200/70 bg-white p-4 shadow-card sm:px-5">
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-navy-900 text-sm font-semibold text-white">{initialsOf(name)}</span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2">
          <span className="sr-only">Quote for </span>
          <span className="break-words text-base font-semibold text-navy-900">{name}</span>
          {typeLabel && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium capitalize text-brand-700">{typeLabel}</span>}
        </p>
        {details.length > 0 && (
          <ul className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-navy-500">
            {details.map((detail) => <li key={detail} className="min-w-0 break-words">{detail}</li>)}
          </ul>
        )}
      </div>
      {action}
    </section>
  );
}
