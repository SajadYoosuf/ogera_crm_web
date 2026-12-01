"use client";

/**
 * /dashboard/sales — the sales register. Every signed-in role sees it; the server decides which sales each
 * person gets. Filters, search, sort and page live in the URL, so a filtered view survives a refresh.
 *
 * Row click opens the sale (dashboard/sales/[id], next section). "New sale" opens the create form (dashboard/sales/new, next section).
 */

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR, PAGE_TOP_BAR_ACTIONS, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { SALE_PAGE_SIZES, SALE_SOURCES, ORDER_STATUSES, PAYMENT_STATUSES, type SaleListItem, type SaleSortField } from "./types";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, SALE_SOURCE_LABEL, OrderStatusBadge, PaymentStatusBadge, SaleSourceBadge } from "./components/SaleBadges";
import { hasSalesFilters } from "./query";
import { useSalesRegister } from "./hooks/useSalesRegister";

// Phones: 16px input text (stops iOS zoom) and 44px targets. Desktop: 38-40px and 14px text.
const FIELD =
  "h-11 rounded-lg border border-[#E5E7EA] bg-white px-3 text-base text-[#1A1C21] outline-none focus:border-[#0E4D3A] focus:ring-2 focus:ring-[#0E4D3A]/15 sm:h-10 sm:text-sm";
const BUTTON =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10";
const PRIMARY = `${BUTTON} bg-[#0E4D3A] text-white hover:bg-[#0A3A2B]`;
const GHOST = `${BUTTON} border border-[#E5E7EA] bg-white text-[#3A3E4A] hover:bg-[#F4FBF7]`;

export default function SalesView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const savedSaleNo = searchParams.get("created");
  const sales = useSalesRegister();
  const { state, data, error, loading, forHeads, branches, searchText, setSearchText, update, reload, clearFilters } = sales;

  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / state.limit));
  const rows = data?.items ?? [];
  const filtered = hasSalesFilters(state);
  const from = total === 0 ? 0 : (state.page - 1) * state.limit + 1;
  const to = Math.min(total, state.page * state.limit);

  const sortBy = (field: SaleSortField) => {
    if (state.sort_by === field) update({ sort_dir: state.sort_dir === "desc" ? "asc" : "desc" });
    else update({ sort_by: field, sort_dir: "desc" });
  };
  const ariaSort = (field: SaleSortField) =>
    state.sort_by === field ? (state.sort_dir === "asc" ? "ascending" : "descending") : "none";

  return (
    <div className="flex flex-1 flex-col bg-[#F4FBF7]">
      <header className={PAGE_TOP_BAR}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="text-[22px] font-bold tracking-[-0.01em] text-[#1A1C21] sm:text-[26px]">Sales</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS}>
          <Link href="/dashboard/sales/new" className={PRIMARY}>New sale</Link>
          <NavbarUserSection />
        </div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-5 sm:px-6 sm:py-6">
        {savedSaleNo && (
          <p role="status" className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            Sale {savedSaleNo} saved.
            <button type="button" className="inline-flex min-h-11 items-center px-2 text-xs font-semibold underline sm:min-h-0 sm:px-0" onClick={() => router.replace("/dashboard/sales")}>Dismiss</button>
          </p>
        )}
        <section aria-label="Filters" className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5E7EA] bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-[#3A3E4A] sm:col-span-2 xl:col-span-2">
            Search
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Sale no., customer name or phone"
              className={FIELD}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Order status
            <select className={FIELD} value={state.order_status ?? ""} onChange={(e) => update({ order_status: (e.target.value || undefined) as typeof state.order_status })}>
              <option value="">All</option>
              {ORDER_STATUSES.map((status) => <option key={status} value={status}>{ORDER_STATUS_LABEL[status]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Payment status
            <select className={FIELD} value={state.payment_status ?? ""} onChange={(e) => update({ payment_status: (e.target.value || undefined) as typeof state.payment_status })}>
              <option value="">All</option>
              {PAYMENT_STATUSES.map((status) => <option key={status} value={status}>{PAYMENT_STATUS_LABEL[status]}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            Source
            <select className={FIELD} value={state.source ?? ""} onChange={(e) => update({ source: (e.target.value || undefined) as typeof state.source })}>
              <option value="">All</option>
              {SALE_SOURCES.map((source) => <option key={source} value={source}>{SALE_SOURCE_LABEL[source]}</option>)}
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
            From
            <input type="date" className={FIELD} value={state.from ?? ""} onChange={(e) => update({ from: e.target.value || undefined })} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#3A3E4A]">
            To
            <input type="date" className={FIELD} value={state.to ?? ""} onChange={(e) => update({ to: e.target.value || undefined })} />
          </label>
          {filtered ? (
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

        {!error && loading && !data ? <SalesSkeleton /> : null}

        {!error && data && total === 0 ? (
          <div className="rounded-xl border border-dashed border-[#C9D8CF] bg-white p-8 text-center text-sm text-[#3A3E4A]">
            {filtered ? (
              <>
                <p>No results for these filters.</p>
                <button type="button" className={`${GHOST} mt-3`} onClick={clearFilters}>Clear filters</button>
              </>
            ) : (
              <>
                <p>No sales yet. Create the first one.</p>
                <Link href="/dashboard/sales/new" className={`${PRIMARY} mt-3`}>New sale</Link>
              </>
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
                    onClick={() => router.push(`/dashboard/sales/${row.id}`)}
                    className="block w-full rounded-xl border border-[#E5E7EA] bg-white p-4 text-left active:bg-[#F4FBF7]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#1A1C21]">{row.sale_no}</span>
                      <OrderStatusBadge status={row.order_status} />
                    </div>
                    <p className="mt-1 text-sm text-[#3A3E4A]">{row.customer.name ?? "No name"} · {row.customer.phone}</p>
                    <p className="mt-1 truncate text-xs text-[#6B7280]">{row.items_summary}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <PaymentStatusBadge status={row.payment_status} />
                      <SaleSourceBadge source={row.source} />
                      <span className="ml-auto text-sm font-semibold text-[#1A1C21]">{formatRupees(row.total_amount)}</span>
                    </div>
                    <p className="mt-2 text-xs text-[#6B7280]">
                      {formatDate(row.sold_at.slice(0, 10))} · Balance {formatRupees(row.balance_due)} · {row.branch.name}
                    </p>
                  </button>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto rounded-xl border border-[#E5E7EA] bg-white md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#E5E7EA] bg-[#F8FAF9] text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-3">Sale no.</th>
                    <th className="px-3 py-3" aria-sort={ariaSort("sold_at")}>
                      <SortButton label="Date" active={state.sort_by === "sold_at"} dir={state.sort_dir} onClick={() => sortBy("sold_at")} />
                    </th>
                    <th className="whitespace-nowrap px-3 py-3">Customer</th>
                    {forHeads ? <th className="px-3 py-3">Branch</th> : null}
                    <th className="px-3 py-3">Items</th>
                    <th className="px-3 py-3 text-right" aria-sort={ariaSort("total_amount")}>
                      <SortButton label="Total" align="right" active={state.sort_by === "total_amount"} dir={state.sort_dir} onClick={() => sortBy("total_amount")} />
                    </th>
                    <th className="whitespace-nowrap px-3 py-3 text-right">Paid</th>
                    <th className="whitespace-nowrap px-3 py-3 text-right">Balance</th>
                    <th className="whitespace-nowrap px-3 py-3">Payment</th>
                    <th className="whitespace-nowrap px-3 py-3">Order</th>
                    <th className="whitespace-nowrap px-3 py-3">Source</th>
                    <th className="whitespace-nowrap px-3 py-3">Created by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  {rows.map((row) => (
                    <SaleRow key={row.id} row={row} showBranch={forHeads} onOpen={() => router.push(`/dashboard/sales/${row.id}`)} />
                  ))}
                </tbody>
              </table>
            </div>

            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#3A3E4A]">
              <div className="flex items-center gap-2">
                <label htmlFor="sales-page-size" className="whitespace-nowrap text-xs">Rows per page</label>
                <select
                  id="sales-page-size"
                  className={FIELD}
                  value={state.limit}
                  onChange={(e) => update({ limit: Number(e.target.value) })}
                >
                  {SALE_PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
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

function SortButton({ label, active, dir, onClick, align = "left" }: { label: string; active: boolean; dir: "asc" | "desc"; onClick: () => void; align?: "left" | "right" }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1 font-semibold uppercase tracking-wide ${align === "right" ? "justify-end" : ""} ${active ? "text-[#0E4D3A]" : ""}`}>
      {label}
      <span aria-hidden="true">{active ? (dir === "asc" ? "▲" : "▼") : "↕"}</span>
    </button>
  );
}

function SaleRow({ row, showBranch, onOpen }: { row: SaleListItem; showBranch: boolean; onOpen: () => void }) {
  return (
    <tr onClick={onOpen} className="cursor-pointer align-top hover:bg-[#F4FBF7]">
      <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#1A1C21]">
        <Link href={`/dashboard/sales/${row.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{row.sale_no}</Link>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">{formatDate(row.sold_at.slice(0, 10))}</td>
      <td className="px-3 py-3">
        <div className="font-medium text-[#1A1C21]">{row.customer.name ?? "No name"}</div>
        <div className="text-xs text-[#6B7280]">{row.customer.phone}</div>
      </td>
      {showBranch ? <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">{row.branch.name}</td> : null}
      <td className="max-w-[220px] px-3 py-3 text-[#3A3E4A]">
        <span className="line-clamp-2">{row.items_summary || "—"}</span>
      </td>
      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-[#1A1C21]">{formatRupees(row.total_amount)}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-[#3A3E4A]">{formatRupees(row.paid_amount)}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-[#3A3E4A]">{formatRupees(row.balance_due)}</td>
      <td className="px-3 py-3"><PaymentStatusBadge status={row.payment_status} /></td>
      <td className="px-3 py-3"><OrderStatusBadge status={row.order_status} /></td>
      <td className="px-3 py-3"><SaleSourceBadge source={row.source} /></td>
      <td className="whitespace-nowrap px-3 py-3 text-[#3A3E4A]">{row.created_by.name ?? "—"}</td>
    </tr>
  );
}

function SalesSkeleton() {
  return (
    <div className="space-y-3 rounded-xl border border-[#E5E7EA] bg-white p-4" aria-label="Loading sales" role="status">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-10 animate-pulse rounded-lg bg-[#EEF2F0]" />
      ))}
    </div>
  );
}
