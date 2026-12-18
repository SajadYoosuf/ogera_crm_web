"use client";

/**
 * QuotationList — paginated table of quotes with status pill and actions.
 * Used on /dashboard/quotations (all quotes) and on the per-contact quotations tab.
 */

import { ChevronDown, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatDate, formatRupees } from "@/lib/shared/format";
import { Button, Card, Checkbox, EmptyState, ErrorState, IconButton, Input, Modal, SelectMenu, Skeleton, Table, TableWrap, Td, Th, THead, Tooltip, Tr, UiIcon, buttonClass, toast } from "@/components/ui";
import { useQuotations } from "../hooks/useQuotations";
import { QuoteStatusBadge } from "./QuoteStatusBadge";
import { convertQuotationsBulk, type QuotationListQuery } from "../api/quotations";
import type { QuoteStatus } from "../types";

const QUOTE_PAGE_SIZES = [10, 20, 50] as const;
const ALL = "__all__";
const READY = "__ready__";
const STATUS_OPTIONS = [
  { value: ALL, label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
];

type Props = {
  /** Pre-filter to a contact's quotes (omit for the global list). */
  contactId?: number;
  /** Href for the "New quote" button; omit to hide it. */
  newHref?: string;
  /** Optional: control the status filter from outside (the summary strip's tiles set it). */
  status?: QuoteStatus | "";
  onStatusChange?: (status: QuoteStatus | "") => void;
  /** Shown between the "New quote" row and the table, e.g. the summary strip. */
  summary?: React.ReactNode;
  /** Show only accepted quotes with no sale yet, and let people turn the selected ones into sales. */
  readyToConvert?: boolean;
  onReadyToConvertChange?: (on: boolean) => void;
  /** Called after quotes changed here (sales made), so a summary strip can refresh. */
  onChanged?: () => void;
};

const PAGER_BUTTON = "tap-square flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8";

export function QuotationList({ contactId, newHref, status: controlledStatus, onStatusChange, summary, readyToConvert = false, onReadyToConvertChange, onChanged }: Props) {
  const { token } = useAuth();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<10 | 20 | 50>(10);
  const [ownStatus, setOwnStatus] = useState<QuoteStatus | "">("");
  const status = controlledStatus ?? ownStatus;
  const setStatus = (next: QuoteStatus | "") => {
    onReadyToConvertChange?.(false); // choosing a status leaves the "ready to convert" list
    if (onStatusChange) onStatusChange(next); else setOwnStatus(next);
  };

  const [oldestFirst, setOldestFirst] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");

  // Wait until typing pauses, so each letter does not send a request.
  useEffect(() => {
    const next = searchText.trim();
    if (next === search) return;
    const timer = setTimeout(() => { setSearch(next); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [searchText, search]);

  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [converting, setConverting] = useState(false);

  // A filter chosen from outside starts again at page 1 (adjusted during render, not in an effect).
  const filterKey = `${status}|${readyToConvert}`;
  const [seenFilter, setSeenFilter] = useState(filterKey);
  if (seenFilter !== filterKey) {
    setSeenFilter(filterKey);
    setPage(1);
    setSelected(new Set());
  }

  const query: QuotationListQuery = { page, limit, ...(contactId ? { contact_id: contactId } : {}), ...(readyToConvert ? { ready_to_convert: true } : status ? { status } : {}), ...(oldestFirst ? { order: "asc" as const } : {}), ...(search ? { search } : {}) };
  const router = useRouter();
  const { data, loading, error, reload } = useQuotations(query);

  const rows = data?.items ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const columns = (contactId ? 6 : 7) + (readyToConvert ? 1 : 0);
  const pickable = readyToConvert ? rows.filter((q) => q.sale_id === null) : [];
  const allPicked = pickable.length > 0 && pickable.every((q) => selected.has(q.id));
  const toggleOne = (id: number, on: boolean) => setSelected((prev) => { const next = new Set(prev); if (on) next.add(id); else next.delete(id); return next; });
  const togglePage = (on: boolean) => setSelected(on ? new Set(pickable.map((q) => q.id)) : new Set());

  async function convertSelected() {
    if (!token || selected.size === 0) return;
    setConverting(true);
    try {
      const result = await convertQuotationsBulk(token, [...selected]);
      if (result.converted > 0) toast.success(`${result.converted} ${result.converted === 1 ? "sale" : "sales"} created.`);
      if (result.failed > 0) {
        const first = result.results.find((item) => !item.ok);
        toast.error(`${result.failed} could not be converted${first?.error ? `: ${first.error}` : "."}`);
      }
      setSelected(new Set());
      setConfirmOpen(false);
      reload();
      onChanged?.();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "The quotes could not be converted. Try again.");
      setConfirmOpen(false);
    } finally {
      setConverting(false);
    }
  }

  return (
    <div className="space-y-4">
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-sm text-navy-500">{data ? <><span className="font-medium text-navy-800">{total.toLocaleString("en-IN")}</span> {status ? "matching quotations" : total === 1 ? "quotation" : "quotations"}</> : "Loading quotations…"}</p>
      {newHref && <Link href={newHref} aria-label="New quote" className={buttonClass("primary", "md", "max-sm:size-11 max-sm:px-0!")}><Plus className="size-4" aria-hidden="true" /><span className="max-sm:sr-only">New quote</span></Link>}
    </div>
    {summary}
    <Card padded={false} accent className="overflow-visible">
      <div className="flex items-center justify-between gap-2 border-b border-navy-100 p-3 sm:flex-wrap sm:gap-3 sm:p-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-wrap">
          {!contactId && (
            <Input
              type="search"
              aria-label="Search by contact"
              placeholder="Search contact name or phone"
              maxLength={100}
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              leading={<Search className="size-4" aria-hidden="true" />}
              trailing={searchText ? <button type="button" aria-label="Clear search" onClick={() => setSearchText("")} className="tap-square flex size-9 items-center justify-center rounded-md text-navy-500 hover:text-navy-900"><X className="size-4" aria-hidden="true" /></button> : undefined}
              wrapperClassName="min-w-0 flex-1 sm:w-72 sm:flex-none"
            />
          )}
          <SelectMenu aria-label="Status" value={readyToConvert ? READY : status || ALL} onValueChange={(value) => { if (value === READY) onReadyToConvertChange?.(true); else setStatus(value === ALL ? "" : (value as QuoteStatus)); setPage(1); }} options={onReadyToConvertChange ? [...STATUS_OPTIONS, { value: READY, label: "Ready to convert" }] : STATUS_OPTIONS} wrapperClassName="min-w-0 flex-1 sm:w-44 sm:flex-none" />
          <SelectMenu aria-label="Per page" value={String(limit)} onValueChange={(value) => { setLimit(Number(value) as 10 | 20 | 50); setPage(1); }} options={QUOTE_PAGE_SIZES.map((size) => ({ value: String(size), label: `${size} per page` }))} wrapperClassName="hidden w-36 sm:block" />
        </div>
        <div className="flex items-center gap-2">
          <IconButton label="Refresh" icon="refresh" variant="secondary" onClick={reload} />
        </div>
      </div>

      {readyToConvert && !error && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-100 bg-warning-50/60 px-3 py-3 sm:px-4">
          <p className="min-w-0 text-sm text-navy-700">Accepted quotes with no sale yet. Select the ones to turn into sales.</p>
          <div className="flex items-center gap-3">
            {pickable.length > 0 && <Checkbox label="Select this page" checked={allPicked ? true : selected.size > 0 ? "indeterminate" : false} onCheckedChange={togglePage} />}
            <Button variant="primary" disabled={selected.size === 0 || converting} onClick={() => setConfirmOpen(true)}>
              {selected.size > 0 ? `Create ${selected.size} ${selected.size === 1 ? "sale" : "sales"}` : "Create sales"}
            </Button>
          </div>
        </div>
      )}

      {error && <div className="p-4"><ErrorState title="Couldn't load quotations" description={error} onRetry={reload} /></div>}

      {!error && (
        <div className="overflow-hidden rounded-b-card">
          {/* Phones: one card per quote */}
          <ul className="divide-y divide-navy-100 border-t border-navy-100 md:hidden">
            {loading && !data && Array.from({ length: 4 }, (_, row) => <li key={row} className="px-4 py-4"><Skeleton className="h-10 w-full" /></li>)}
            {(!loading || data) && rows.map((q) => (
              <li key={q.id} className={readyToConvert ? "flex items-center pl-4" : undefined}>
                {readyToConvert && <Checkbox label={<span className="sr-only">Select {q.quote_no}</span>} checked={selected.has(q.id)} disabled={q.sale_id !== null} onCheckedChange={(on) => toggleOne(q.id, on)} />}
                <Link href={`/dashboard/contacts/${contactId ?? q.contact_id}/quotations/${q.id}`} className={`flex items-center gap-3 py-3.5 active:bg-brand-50/60 ${readyToConvert ? "min-w-0 flex-1 pl-3 pr-4" : "px-4"}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium tabular-nums text-navy-900">{q.quote_no}</span>
                      <QuoteStatusBadge status={q.status} />
                    </div>
                    {!contactId && <p className="mt-0.5 truncate text-sm text-navy-700">{q.contact_name}</p>}
                    <p className="mt-0.5 text-xs text-navy-500">{q.valid_until ? `Valid until ${formatDate(q.valid_until)}` : `Created ${formatDate(q.created_at)}`}</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-navy-900">{formatRupees(q.total_amount)}</span>
                  <UiIcon name="chevron" className="-rotate-90 text-navy-300" />
                </Link>
              </li>
            ))}
          </ul>

          <TableWrap className="hidden md:block">
            <Table>
              <THead>
                <tr>
                  {readyToConvert && <Th className="w-px"><span className="sr-only">Select</span></Th>}
                  <Th>Quote #</Th>
                  {!contactId && <Th>Contact</Th>}
                  <Th>Status</Th>
                  <Th align="right">Total</Th>
                  <Th>Valid until</Th>
                  <Th aria-sort={oldestFirst ? "ascending" : "descending"}>
                    <button
                      type="button"
                      onClick={() => { setOldestFirst((value) => !value); setPage(1); }}
                      title={oldestFirst ? "Oldest first. Click for newest first." : "Newest first. Click for oldest first."}
                      className="-mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35"
                    >
                      Created
                      <ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${oldestFirst ? "rotate-180" : ""}`} aria-hidden="true" />
                    </button>
                  </Th>
                  <Th className="w-px"><span className="sr-only">Open</span></Th>
                </tr>
              </THead>
              <tbody>
                {loading && !data && Array.from({ length: 5 }, (_, row) => (
                  <tr key={row} className="border-b border-navy-100 last:border-0">
                    <td colSpan={columns} className="px-5 py-3.5"><Skeleton className="h-4 w-full" /></td>
                  </tr>
                ))}
                {(!loading || data) && rows.map((q) => {
                  const detailHref = `/dashboard/contacts/${contactId ?? q.contact_id}/quotations/${q.id}`;
                  return (
                    <Tr key={q.id} interactive onClick={(event) => { if (!(event.target as HTMLElement).closest("a,button")) router.push(detailHref); }}>
                      {readyToConvert && (
                        <Td className="w-px">
                          <Checkbox label={<span className="sr-only">Select {q.quote_no}</span>} checked={selected.has(q.id)} disabled={q.sale_id !== null} onCheckedChange={(on) => toggleOne(q.id, on)} />
                        </Td>
                      )}
                      <Td className="whitespace-nowrap font-medium tabular-nums text-navy-900">
                        <Link href={detailHref} className="rounded-sm hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/35">{q.quote_no}</Link>
                      </Td>
                      {!contactId && <Td className="text-navy-900">{q.contact_name}</Td>}
                      <Td><QuoteStatusBadge status={q.status} /></Td>
                      <Td align="right" className="font-medium text-navy-900">{formatRupees(q.total_amount)}</Td>
                      <Td>{q.valid_until ? formatDate(q.valid_until) : "—"}</Td>
                      <Td className="text-navy-500">{formatDate(q.created_at)}</Td>
                      <Td align="right" className="w-px py-1.5">
                        <Tooltip label="Open quote">
                          <Link href={detailHref} aria-label={`Open ${q.quote_no}`} className={buttonClass("ghost", "sm", "size-9 px-0! text-navy-500 hover:bg-brand-50 hover:text-brand-700 sm:size-8")}>
                            <UiIcon name="eye" className="size-[18px]" />
                          </Link>
                        </Tooltip>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableWrap>

          {!loading && data && rows.length === 0 && (
            <EmptyState title={search ? `No quotations match “${search}”.` : readyToConvert ? "Every accepted quote has a sale" : status ? "No quotations with this status" : "No quotations yet"} description={search ? "Try a different name or phone number." : readyToConvert ? "Nothing is waiting to be converted." : status ? "Try another status." : "Quotations you create appear here."} action={newHref && !status && !readyToConvert && !search ? <Link href={newHref} className={buttonClass("primary")}><Plus className="size-4" aria-hidden="true" />New quote</Link> : undefined} />
          )}

          {total > 0 && (
            <nav aria-label="Quotations pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5">
              <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{(page - 1) * limit + 1}–{Math.min(total, page * limit)}</span> of <span className="font-medium text-navy-800">{total}</span></p>
              {pageCount > 1 && (
                <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                  <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className={PAGER_BUTTON}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                  </button>
                  <span className="px-2 text-[13px] tabular-nums text-navy-700"><span className="font-semibold text-navy-900">{page}</span> / {pageCount}</span>
                  <button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))} className={PAGER_BUTTON}>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                  </button>
                </div>
              )}
            </nav>
          )}
        </div>
      )}
    </Card>
    <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} busy={converting} size="sm" title={`Create ${selected.size} ${selected.size === 1 ? "sale" : "sales"}?`} description="Each selected quote becomes a sale with the same items and prices. This cannot be undone in bulk."
      footer={<><Button disabled={converting} onClick={() => setConfirmOpen(false)}>Cancel</Button><Button variant="primary" loading={converting} onClick={convertSelected}>{converting ? "Creating…" : "Create sales"}</Button></>}>
      <p className="text-sm text-navy-600">A quote that cannot be converted (for example, no branch on the contact) is skipped and reported. The rest still go through.</p>
    </Modal>
    </div>
  );
}
