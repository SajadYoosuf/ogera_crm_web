"use client";

/**
 * /dashboard/products — the price list. All staff can view it; admin and manager can also add.
 * Each row opens the product's own page. Search, status, sort and page are kept in the URL,
 * so going back from a product returns to the same view.
 */

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { EmptyState, ErrorState, Input, SegmentedControl, SelectMenu, Skeleton, StatusPill, UiIcon, buttonClass, cn } from "@/components/ui";
import { Pager } from "@/components/ui/Pager";
import { errorText } from "@/components/settings/ui";
import { useAuth } from "@/context/AuthContext";
import { listProducts, type ProductListResponse, type ProductSort } from "./api/products";
import { PriceTag } from "./components/PriceTag";
import { fieldValue, useCanManageProducts } from "./shared";

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;
const CARD = "rounded-card border border-navy-200/70 bg-white shadow-card";

type Status = "active" | "inactive" | "all";
const ACTIVE_PARAM: Record<Status, boolean | undefined> = { active: true, inactive: false, all: undefined };

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "name", label: "Name A–Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "updated_desc", label: "Recently updated" },
];

export default function ProductsView() {
  const { token } = useAuth();
  const canManage = useCanManageProducts();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const status: Status = params.get("status") === "inactive" ? "inactive" : params.get("status") === "all" ? "all" : "active";
  const sort = SORT_OPTIONS.find((o) => o.value === params.get("sort"))?.value ?? "name";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const query = params.get("q") ?? "";

  const [search, setSearch] = useState(query);
  const [data, setData] = useState<ProductListResponse | null>(null);
  const [counts, setCounts] = useState<{ active: number; inactive: number } | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  const setParams = useCallback((changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const text = next.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  useEffect(() => {
    if (search.trim() === query) return;
    const t = window.setTimeout(() => setParams({ q: search.trim() || null, page: null }), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [search, query, setParams]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) { setLoading(true); setLoadError(""); }
        return listProducts(token, { q: query, active: ACTIVE_PARAM[status], sort, skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE });
      })
      .then((res) => { if (!cancelled) setData(res); })
      .catch((caught) => { if (!cancelled) setLoadError(errorText(caught, "Could not load products.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, query, status, sort, page, attempt]);

  // How many are in each tab. Only the totals are used, so one row each is asked for.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([listProducts(token, { active: true, limit: 1 }), listProducts(token, { active: false, limit: 1 })])
      .then(([on, off]) => { if (!cancelled) setCounts({ active: on.total, inactive: off.total }); })
      .catch(() => {/* the tabs still work without counts */});
    return () => { cancelled = true; };
  }, [token]);

  const tab = (value: Status, label: string, count: number | undefined) => ({
    value,
    label: (
      <span className="inline-flex items-center gap-1.5">
        {label}
        {count !== undefined && <span className="rounded-full bg-navy-100 px-1.5 text-xs tabular-nums text-navy-600">{count.toLocaleString("en-IN")}</span>}
      </span>
    ),
  });

  const addLink = (label: string, compact = false) => (
    <Link href="/dashboard/products/new" aria-label={label} className={buttonClass("primary", "md", compact ? "max-sm:size-11 max-sm:px-0!" : undefined)}>
      <Plus className="size-4" aria-hidden="true" /> <span className={compact ? "max-sm:sr-only" : undefined}>{label}</span>
    </Link>
  );

  return (
    <div className="flex flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Products</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <main className="min-w-0 flex-1 space-y-4 px-4 py-4 sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Input aria-label="Search products" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU" leading={<UiIcon name="search" className="size-4" />} wrapperClassName="w-full lg:max-w-md lg:flex-1" />
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:items-center sm:gap-3 lg:ml-auto">
            <div className="col-span-2 sm:col-auto"><SegmentedControl label="Status" value={status} onValueChange={(value) => setParams({ status: value === "active" ? null : value, page: null })} options={[tab("active", "Active", counts?.active), tab("inactive", "Inactive", counts?.inactive), tab("all", "All", counts ? counts.active + counts.inactive : undefined)]} /></div>
            <SelectMenu aria-label="Sort products" value={sort} onValueChange={(value) => setParams({ sort: value === "name" ? null : value, page: null })} options={SORT_OPTIONS} wrapperClassName="w-full sm:w-48" />
            {canManage && addLink("Add product", true)}
          </div>
        </div>

        {loading && !data ? (
          <div aria-busy="true" aria-label="Loading products" className={cn(CARD, "divide-y divide-navy-100")}>
            {Array.from({ length: 6 }, (_, row) => <div key={row} className="flex items-center gap-4 px-5 py-4"><Skeleton className="h-4 w-48" /><Skeleton className="ml-auto h-5 w-24" /></div>)}
          </div>
        ) : loadError ? (
          <ErrorState title="Couldn't load products" description={loadError} onRetry={() => setAttempt((n) => n + 1)} />
        ) : data && data.items.length === 0 ? (
          <div className={CARD}>
            <EmptyState
              icon="inbox"
              title={query ? "No products match your search" : status === "inactive" ? "No inactive products" : "No products yet"}
              description={query ? "Try a different name or SKU." : undefined}
              action={canManage && !query && status !== "inactive" ? addLink("Add the first product") : undefined}
            />
          </div>
        ) : data ? (
          <section aria-label="Price list" aria-busy={loading} className={cn(CARD, "overflow-hidden", loading && "opacity-60")}>
            <ul className="m-0 list-none divide-y divide-navy-100 p-0">
              {data.items.map((item) => {
                const details = item.list_fields.map((f) => ({ label: f.field_label, value: fieldValue(f.field_type, f.value) })).filter((f) => f.value);
                return (
                  <li key={item.id}>
                    <Link href={`/dashboard/products/${item.id}`} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-brand-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-600/40 sm:gap-4 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className={cn("break-words text-sm font-semibold", item.is_active ? "text-navy-900" : "text-navy-500")}>{item.name}</span>
                          {!item.is_active && <StatusPill tone="neutral" size="sm">Inactive</StatusPill>}
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-navy-500">
                          {item.sku && <span className="tabular-nums">{item.sku}</span>}
                          {details.map((f) => <span key={f.label}>{f.label}: <span className="text-navy-700">{f.value}</span></span>)}
                        </p>
                      </div>
                      <PriceTag price={item.price} offer={item.offer_price} className="shrink-0" />
                      <UiIcon name="chevron" className="size-4 shrink-0 -rotate-90 text-navy-300 group-hover:text-brand-700" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pager page={page} pageSize={PAGE_SIZE} total={data.total} noun="products" label="Products pagination" onPage={(next) => setParams({ page: next > 1 ? String(next) : null })} />
          </section>
        ) : null}
      </main>
    </div>
  );
}
