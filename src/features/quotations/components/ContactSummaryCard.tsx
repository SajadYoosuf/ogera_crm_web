"use client";

/**
 * ContactSummaryCard — the contact a quote is for, shown at the top of the quote form
 * so the person creating it always sees who it is for.
 */

type Props = {
  name: string;
  phone: string;
  district?: string | null;
  address?: string | null;
  branchName?: string | null;
  typeLabel?: string | null;
  /** Shown on the right, e.g. "Change contact". Omit for a read-only card. */
  action?: React.ReactNode;
};

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-navy-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-navy-900">{value || "—"}</dd>
    </div>
  );
}

export function ContactSummaryCard({ name, phone, district, address, branchName, typeLabel, action }: Props) {
  return (
    <section className="rounded-card border border-navy-200/70 bg-white shadow-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-navy-500">Quote for </p>
          <h2 className="mt-0.5 truncate text-lg font-bold text-navy-900">{name}</h2>
          {typeLabel && <span className="mt-1 inline-block rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-brand-700">{typeLabel}</span>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Phone" value={phone} />
        <Field label="Branch" value={branchName} />
        <Field label="District" value={district} />
        <Field label="Address" value={address} />
      </dl>
    </section>
  );
}
