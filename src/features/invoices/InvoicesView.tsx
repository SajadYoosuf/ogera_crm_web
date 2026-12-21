"use client";

/**
 * /dashboard/invoices — the invoice register. Summary tiles, filters (status incl. overdue, payment, dates, search),
 * and a paged table. Filters and page live in the URL, so a filtered view survives a refresh.
 *
 * The server decides which invoices each person sees (invoices:read and their record scope). Invoices are raised
 * from a sale (sale detail page -> "Create invoice"), so there is no "New invoice" button here.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { PAYMENT_STATUSES } from "@/features/sales/types";
import { PAYMENT_STATUS_LABEL } from "@/features/sales/components/SaleBadges";
import { INVOICE_FILTER_STATUSES, INVOICE_PAGE_SIZES, type InvoiceFilterStatus, type InvoiceListItem } from "./types";
import { InvoiceStatusBadge, TaxInvoiceBadge, invoiceNumberLabel } from "./components/InvoiceBadges";
import { InvoiceSummary } from "./components/InvoiceSummary";
import { useInvoicesRegister } from "./hooks/useInvoicesRegister";

// Phones: 16px input text (stops iOS zoom) and 44px targets. Desktop: 38-40px and 14px text.
const FIELD =
  "h-11 rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:h-10 sm:text-sm";
const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;

const FILTER_STATUS_LABEL: Record<InvoiceFilterStatus, string> = {
  draft: "Draft",
  issued: "Issued",
  overdue: "Overdue",
  void: "Void",
};

export default function InvoicesView() {
  const router = useRouter();
  const { state, data, error, loading, forHeads, branches, searchText, setSearchText, update, reload, hasFilters, clearFilters } =
    useInvoicesRegister();

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / state.limit));
  const rows = data?.items ?? [];
  const from = total === 0 ? 0 : (state.page - 1) * state.limit + 1;
  const to = Math.min(total, state.page * state.limit);
  const open = (row: InvoiceListItem) => router.push(`/dashboard/invoices/${row.id}`);

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Invoices</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        <InvoiceSummary summary={data?.summary ?? null} status={state.status} onPickStatus={(status) => update({ status })} />

        <section aria-label="Filters" className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EA] bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-[#3A3E4A] sm:col-span-2 xl:col-span-2">
            Search
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Invoice no., sale no., customer name or phone"
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Status
            <select className={FIELD} value={state.status ?? ""} onChange={(e) => update({ status: (e.target.value || undefined) as typeof state.status })}>
              <option value="">All</option>
              {INVOICE_FILTER_STATUSES.map((status) => <option key={status} value={status}>{FILTER_STATUS_LABEL[status]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Payment status
            <select className={FIELD} value={state.payment_status ?? ""} onChange={(e) => update({ payment_status: (e.target.value || undefined) as typeof state.payment_status })}>
              <option value="">All</option>
              {PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{PAYMENT_STATUS_LABEL[status]}</option>)}
            </select>
          </label>
          {forHeads ? (
            <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
              Branch
              <select className={FIELD} value={state.branch_id ?? ""} onChange={(e) => update({ branch_id: Number(e.target.value) || undefined })}>
                <option value="">All branches</option>
                {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
              </select>
            </label>
          ) : null}
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Issued from
            <input type="date" className={FIELD} value={state.from ?? ""} onChange={(e) => update({ from: e.target.value || undefined })} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Issued to
            <input type="date" className={FIELD} value={state.to ?? ""} onChange={(e) => update({ to: e.target.value || undefined })} />
          </label>
          {hasFilters ? (
            <div className="col-span-2 flex items-end xl:col-span-4">
              <button type="button" className={GHOST} onClick={clearFilters}>Clear filters</button>
            </div>
          ) : null}
        </section>

        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F2C4C4] bg-[#FDECEC] p-4 text-sm text-[#B42323]">
            <span>{error}</span>
            <button type="button" className={GHOST} onClick={reload}>Try again</button>
          </div>
        ) : null}

        {!error && loading && !data ? <InvoicesSkeleton /> : null}

        {!error && data && total === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C9D8CF] bg-white p-8 text-center text-sm text-[#3A3E4A]">
            {hasFilters ? (
              <>
                <p>No invoices match these filters.</p>
                <button type="button" className={`${GHOST} mt-3`} onClick={clearFilters}>Clear filters</button>
              </>
            ) : (
              <p>No invoices yet. Open a sale and choose “Create invoice” to raise the first one.</p>
            )}
          </div>
        ) : null}

        {data && total > 0 ? (
          <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {/* Cards below md; the table from md up. */}
            <ul className="space-y-3 md:hidden">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => open(row)}
                    className="block w-full rounded-xl border border-[#E5E7EA] bg-white p-4 text-left active:bg-[#F4FBF7]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#1A1C21]">{invoiceNumberLabel(row)}</span>
                      <InvoiceStatusBadge invoice={row} />
                    </div>
                    <p className="mt-1 text-sm text-[#3A3E4A]">{row.customer.name ?? "No name"}{row.customer.phone ? ` · ${row.customer.phone}` : ""}</p>
                    <p className="mt-1 text-xs text-[#6B7280]">Sale {row.sale.sale_no}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <TaxInvoiceBadge documentType={row.document_type} />
                      <span className="ml-auto text-sm font-semibold text-[#1A1C21]">{formatRupees(row.total_amount)}</span>
                    </div>
                    <p className="mt-2 text-xs text-[#6B7280]">
                      {row.issue_date ? `Issued ${formatDate(row.issue_date)}` : "Not issued"}
                      {row.due_date ? ` · Due ${formatDate(row.due_date)}` : ""} · Balance {formatRupees(row.balance_due)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto rounded-xl border border-[#E5E7EA] bg-white md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#E5E7EA] bg-[#F8FAF9] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3">Invoice no.</th>
                    <th className="whitespace-nowrap px-3 py-3">Customer</th>
                    <th className="whitespace-nowrap px-3 py-3">Sale no.</th>
                    {forHeads ? <th className="px-3 py-3">Branch</th> : null}
                    <th className="whitespace-nowrap px-3 py-3">Issued</th>
                    <th className="whitespace-nowrap px-3 py-3">Due</th>
                    <th className="whitespace-nowrap px-3 py-3 text-right">Total</th>
                    <th className="whitespace-nowrap px-3 py-3 text-right">Balance</th>
                    <th className="whitespace-nowrap px-3 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {rows.map((row) => (
                    <InvoiceRow key={row.id} row={row} showBranch={forHeads} onOpen={() => open(row)} />
                  ))}
                </tbody>
              </table>
            </div>

            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#3A3E4A]">
              <div className="flex items-center gap-2">
                <label htmlFor="invoices-page-size" className="whitespace-nowrap text-xs">Rows per page</label>
                <select id="invoices-page-size" className={FIELD} value={state.limit} onChange={(e) => update({ limit: Number(e.target.value) })}>
                  {INVOICE_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
                </select>
              </div>
              <span>{from}–{to} of {total}</span>
              <div className="flex items-center gap-2">
                <button type="button" className={`${GHOST} px-3`} disabled={state.page <= 1} onClick={() => update({ page: state.page - 1 }, { resetPage: false })}>Previous</button>
                <span className="text-xs">Page {state.page} of {pageCount}</span>
                <button type="button" className={`${GHOST} px-3`} disabled={state.page >= pageCount} onClick={() => update({ page: state.page + 1 }, { resetPage: false })}>Next</button>
              </div>
            </nav>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function InvoiceRow({ row, showBranch, onOpen }: { row: InvoiceListItem; showBranch: boolean; onOpen: () => void }) {
  const isDraft = row.status === "draft";
  return (
    <tr onClick={onOpen} className="cursor-pointer align-top hover:bg-[#F4FBF7]">
      <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#1A1C21]">
        <Link
          href={`/dashboard/invoices/${row.id}`}
          onClick={(e) => e.stopPropagation()}
          className={`hover:underline ${isDraft ? "font-medium italic text-[#5B5F6B]" : ""}`}
        >
          {invoiceNumberLabel(row)}
        </Link>
      </td>
      <td className="px-3 py-3">
        <div className="font-medium text-[#1A1C21]">{row.customer.name ?? "No name"}</div>
        {row.customer.phone ? <div className="text-xs text-[#6B7280]">{row.customer.phone}</div> : null}
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">
        <Link href={`/dashboard/sales/${row.sale.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{row.sale.sale_no}</Link>
      </td>
      {showBranch ? <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">{row.branch.name ?? "—"}</td> : null}
      <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">{formatDate(row.issue_date)}</td>
      <td className={`whitespace-nowrap px-3 py-3 ${row.is_overdue ? "font-semibold text-[#B42323]" : "text-[#3A3E4A]"}`}>{formatDate(row.due_date)}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-[#1A1C21]">{formatRupees(row.total_amount)}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-[#3A3E4A]">{formatRupees(row.balance_due)}</td>
      <td className="px-3 py-3">
        <div className="flex flex-wrap gap-1.5">
          <InvoiceStatusBadge invoice={row} />
          <TaxInvoiceBadge documentType={row.document_type} />
        </div>
      </td>
    </tr>
  );
}

function InvoicesSkeleton() {
  return (
    <div className="space-y-3 rounded-xl border border-[#E5E7EA] bg-white p-4" aria-label="Loading invoices" role="status">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-10 animate-pulse rounded-lg bg-[#EEF2F0]" />
      ))}
    </div>
  );
}
