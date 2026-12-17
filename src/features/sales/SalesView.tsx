"use client";

/**
 * /dashboard/sales — the sales register. Every signed-in role sees it; the server decides which sales each
 * person gets. Filters, search, sort and page live in the URL, so a filtered view survives a refresh.
 *
 * Row click opens the sale (dashboard/sales/[id], next section). "New sale" opens the create form (dashboard/sales/new, next section).
 */

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import DateRangePicker from "@/components/DateRangePicker";
import { Button, Card, EmptyState, ErrorState, Input, SelectMenu, Skeleton, Table, TableWrap, Td, Th, THead, Tr, UiIcon, buttonClass } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { SALE_PAGE_SIZES, SALE_SOURCES, ORDER_STATUSES, PAYMENT_STATUSES, type SaleListItem, type SaleSortField } from "./types";
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, SALE_SOURCE_LABEL, OrderStatusBadge, PaymentStatusBadge, SaleSourceBadge } from "./components/SaleBadges";
import { hasSalesFilters } from "./query";
import { useSalesRegister } from "./hooks/useSalesRegister";
import { useSalesSummary } from "./hooks/useSalesSummary";
import SalesDashboard from "./components/SalesDashboard";

const ALL = "__all__";
const PAGER_BUTTON = "tap-square flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8";
/** A dropdown filter where "All" clears it and the label is the placeholder. */
const withAll = (label: string, options: { value: string; label: string }[]) => [{ value: ALL, label: `All ${label}` }, ...options];

export default function SalesView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const savedSaleNo = searchParams.get("created");
  const sales = useSalesRegister();
  const { state, data, error, loading, forHeads, branches, searchText, setSearchText, update, reload, clearFilters } = sales;
  const [summaryKey, setSummaryKey] = useState(0);
  const summary = useSalesSummary({ from: state.from, to: state.to, branchId: forHeads ? state.branch_id : undefined, reloadKey: summaryKey });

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
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Sales</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-navy-500">{data ? <><span className="font-medium text-navy-800">{total.toLocaleString("en-IN")}</span> {filtered ? "matching sales" : "sales"}</> : "Loading sales…"}</p>
          <Link href="/dashboard/sales/new" aria-label="New sale" className={buttonClass("primary", "md", "max-sm:size-11 max-sm:px-0!")}><Plus className="size-4" aria-hidden="true" /><span className="max-sm:sr-only">New sale</span></Link>
        </div>

        {savedSaleNo && (
          <p role="status" className="flex items-center justify-between gap-3 rounded-control border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">
            Sale {savedSaleNo} saved.
            <button type="button" className="inline-flex min-h-11 items-center px-2 text-[13px] font-medium underline sm:min-h-0 sm:px-0" onClick={() => router.replace("/dashboard/sales")}>Dismiss</button>
          </p>
        )}

        <SalesDashboard
          data={summary.data}
          loading={summary.loading}
          error={summary.error}
          onRetry={() => setSummaryKey((key) => key + 1)}
          activeStatus={state.order_status}
          onPickStatus={(status) => update({ order_status: status })}
        />

        <Card padded={false} accent className="overflow-visible">
          <section aria-label="Filters" className="flex flex-col gap-2 border-b border-navy-100 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
            <Input
              aria-label="Search sales"
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Sale no., name or phone"
              leading={<UiIcon name="search" className="size-4" />}
              wrapperClassName="w-full sm:w-72"
            />
            <DateRangePicker label="Sold between" bare from={state.from ?? ""} to={state.to ?? ""} onChange={(from, to) => update({ from: from || undefined, to: to || undefined })} emptyLabel="Any date" className="w-full sm:w-auto" />
            <div className="grid grid-cols-2 gap-2 sm:contents">
              <SelectMenu aria-label="Order status" placeholder="Order status" value={state.order_status ?? undefined} onValueChange={(v) => update({ order_status: (v === ALL ? undefined : v) as typeof state.order_status })} options={withAll("orders", ORDER_STATUSES.map((status) => ({ value: status, label: ORDER_STATUS_LABEL[status] })))} wrapperClassName="min-w-0 sm:w-40" />
              <SelectMenu aria-label="Payment status" placeholder="Payment" value={state.payment_status ?? undefined} onValueChange={(v) => update({ payment_status: (v === ALL ? undefined : v) as typeof state.payment_status })} options={withAll("payments", PAYMENT_STATUSES.map((status) => ({ value: status, label: PAYMENT_STATUS_LABEL[status] })))} wrapperClassName="min-w-0 sm:w-40" />
              <SelectMenu aria-label="Source" placeholder="Source" value={state.source ?? undefined} onValueChange={(v) => update({ source: (v === ALL ? undefined : v) as typeof state.source })} options={withAll("sources", SALE_SOURCES.map((source) => ({ value: source, label: SALE_SOURCE_LABEL[source] })))} wrapperClassName="min-w-0 sm:w-36" />
              {forHeads ? <SelectMenu aria-label="Branch" placeholder="Branch" value={state.branch_id ? String(state.branch_id) : undefined} onValueChange={(v) => update({ branch_id: v === ALL ? undefined : Number(v) })} options={withAll("branches", branches.map((branch) => ({ value: String(branch.id), label: branch.name })))} wrapperClassName="min-w-0 sm:w-40" /> : null}
            </div>
            {filtered ? <Button variant="ghost" onClick={clearFilters}>Clear filters</Button> : null}
          </section>

          {error ? <div className="p-4"><ErrorState title="Couldn't load sales" description={error} onRetry={reload} /></div> : null}

          {!error && loading && !data ? <SalesSkeleton /> : null}

          {!error && data && total === 0 ? (
            <EmptyState
              title={filtered ? "No results for these filters" : "No sales yet"}
              description={filtered ? "Try different filters or clear them." : "Create the first sale to see it here."}
              action={filtered ? <Button onClick={clearFilters}>Clear filters</Button> : <Link href="/dashboard/sales/new" className={buttonClass("primary")}><Plus className="size-4" aria-hidden="true" />New sale</Link>}
            />
          ) : null}

          {data && total > 0 ? (
            <div className={`transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
              {/* Cards below md; the table from md up. */}
              <ul className="m-0 grid list-none grid-cols-1 gap-3 p-3 sm:grid-cols-2 md:hidden">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button type="button" onClick={() => router.push(`/dashboard/sales/${row.id}`)} className="block w-full rounded-card border border-navy-200/70 bg-white p-3 text-left sm:p-4 shadow-card transition-[border-color,box-shadow] hover:border-brand-200 hover:shadow-glass focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-navy-900">{row.sale_no}</span>
                        <OrderStatusBadge status={row.order_status} />
                      </div>
                      <p className="mt-1 text-sm text-navy-700">{row.customer.name ?? "No name"} · {row.customer.phone}</p>
                      <p className="mt-1 truncate text-xs text-navy-500">{row.items_summary}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <PaymentStatusBadge status={row.payment_status} />
                        <SaleSourceBadge source={row.source} />
                        <span className="ml-auto text-sm font-semibold tabular-nums text-navy-900">{formatRupees(row.total_amount)}</span>
                      </div>
                      <p className="mt-1.5 truncate text-xs text-navy-500">{formatDate(row.sold_at.slice(0, 10))} · Balance {formatRupees(row.balance_due)}<span className="max-sm:hidden"> · {row.branch.name}</span></p>
                    </button>
                  </li>
                ))}
              </ul>

              <TableWrap className="hidden md:block">
                <Table className="[&_td]:px-3 [&_th]:px-3">
                  <THead>
                    <tr>
                      <Th>Sale no.</Th>
                      <Th aria-sort={ariaSort("sold_at")}><SortButton label="Date" active={state.sort_by === "sold_at"} dir={state.sort_dir} onClick={() => sortBy("sold_at")} /></Th>
                      <Th>Customer</Th>
                      {forHeads ? <Th>Branch</Th> : null}
                      <Th>Items</Th>
                      <Th align="right" aria-sort={ariaSort("total_amount")}><SortButton label="Total" align="right" active={state.sort_by === "total_amount"} dir={state.sort_dir} onClick={() => sortBy("total_amount")} /></Th>
                      <Th align="right">Paid</Th>
                      <Th align="right">Balance</Th>
                      <Th>Payment</Th>
                      <Th>Order</Th>
                      <Th className="hidden min-[1680px]:table-cell">Source</Th>
                      <Th className="hidden min-[1680px]:table-cell">Created by</Th>
                    </tr>
                  </THead>
                  <tbody>
                    {rows.map((row) => <SaleRow key={row.id} row={row} showBranch={forHeads} onOpen={() => router.push(`/dashboard/sales/${row.id}`)} />)}
                  </tbody>
                </Table>
              </TableWrap>

              <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5">
                <div className="flex items-center gap-3 text-sm text-navy-500">
                  <SelectMenu aria-label="Rows per page" value={String(state.limit)} onValueChange={(v) => update({ limit: Number(v) })} options={SALE_PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} per page` }))} wrapperClassName="w-36" />
                  <span>Showing <span className="font-medium text-navy-800">{from}–{to}</span> of <span className="font-medium text-navy-800">{total}</span></span>
                </div>
                {pageCount > 1 && (
                  <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                    <button type="button" aria-label="Previous page" className={PAGER_BUTTON} disabled={state.page <= 1} onClick={() => update({ page: state.page - 1 }, { resetPage: false })}>
                      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                    </button>
                    <span className="px-2 text-[13px] tabular-nums text-navy-700"><span className="font-semibold text-navy-900">{state.page}</span> / {pageCount}</span>
                    <button type="button" aria-label="Next page" className={PAGER_BUTTON} disabled={state.page >= pageCount} onClick={() => update({ page: state.page + 1 }, { resetPage: false })}>
                      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                    </button>
                  </div>
                )}
              </nav>
            </div>
          ) : null}
        </Card>
      </main>
    </div>
  );
}

function SortButton({ label, active, dir, onClick, align = "left" }: { label: string; active: boolean; dir: "asc" | "desc"; onClick: () => void; align?: "left" | "right" }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1 font-medium ${align === "right" ? "justify-end" : ""} ${active ? "text-brand-700" : ""}`}>
      {label}
      <span aria-hidden="true" className="text-[10px]">{active ? (dir === "asc" ? "▲" : "▼") : "↕"}</span>
    </button>
  );
}

function SaleRow({ row, showBranch, onOpen }: { row: SaleListItem; showBranch: boolean; onOpen: () => void }) {
  return (
    <Tr interactive onClick={onOpen}>
      <Td className="whitespace-nowrap font-medium text-navy-900"><Link href={`/dashboard/sales/${row.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{row.sale_no}</Link></Td>
      <Td className="whitespace-nowrap">{formatDate(row.sold_at.slice(0, 10))}</Td>
      <Td><div className="font-medium text-navy-900">{row.customer.name ?? "No name"}</div><div className="text-xs text-navy-500">{row.customer.phone}</div></Td>
      {showBranch ? <Td className="whitespace-nowrap">{row.branch.name}</Td> : null}
      <Td className="min-w-[140px] max-w-[200px]"><span className="block truncate" title={row.items_summary || undefined}>{row.items_summary || "—"}</span></Td>
      <Td align="right" className="whitespace-nowrap font-medium text-navy-900">{formatRupees(row.total_amount)}</Td>
      <Td align="right" className="whitespace-nowrap">{formatRupees(row.paid_amount)}</Td>
      <Td align="right" className="whitespace-nowrap">{formatRupees(row.balance_due)}</Td>
      <Td><PaymentStatusBadge status={row.payment_status} /></Td>
      <Td><OrderStatusBadge status={row.order_status} /></Td>
      <Td className="hidden min-[1680px]:table-cell"><SaleSourceBadge source={row.source} /></Td>
      <Td className="hidden whitespace-nowrap min-[1680px]:table-cell">{row.created_by.name ?? "—"}</Td>
    </Tr>
  );
}

function SalesSkeleton() {
  return (
    <div className="divide-y divide-navy-100" aria-label="Loading sales" role="status">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-3.5"><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-40" /><Skeleton className="ml-auto h-4 w-20" /></div>
      ))}
    </div>
  );
}
