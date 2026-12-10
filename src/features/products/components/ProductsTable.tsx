"use client";

/**
 * ProductsTable — the product list, shared by /dashboard/products (all staff) and Settings → Products & Fields.
 *
 * Search by name or SKU, filter by active state, columns from the admin's "show in list" product fields.
 * Add, edit and deactivate appear only when canManage is true (admin and manager). The server checks every write too.
 */

import { useCallback, useEffect, useState } from "react";
import {
  listProducts,
  updateProduct,
  type Product,
  type ProductListItem,
  type ProductListResponse,
  type ProductSort,
  getProduct,
} from "@/features/products/api/products";
import { listProductFields, type ProductFieldDefinition } from "@/features/settings/api/fields";
import ProductForm from "./ProductForm";
import { errorText } from "@/components/settings/ui";
import { Button, Card, EmptyState, ErrorState, Input, SegmentedControl, SelectMenu, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, UiIcon } from "@/components/ui";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 300;

type ActiveFilter = "all" | "active" | "inactive";

const FILTER_TO_PARAM: Record<ActiveFilter, boolean | undefined> = {
  all: undefined,
  active: true,
  inactive: false,
};

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: "name", label: "Name A–Z" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "updated_desc", label: "Recently updated" },
];

function formatMoney(value: string | null): string {
  if (value === null || value === "") return "—";
  const n = Number(value);
  return Number.isNaN(n) ? value : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function formatListValue(type: string, value: string | number | boolean | null): string {
  if (value === null || value === undefined || value === "") return "—";
  if (type === "boolean") return value === true ? "Yes" : "No";
  if (type === "number" && typeof value === "number") return value.toLocaleString("en-IN");
  return String(value);
}

export default function ProductsTable({ token, canManage }: { token: string; canManage: boolean }) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<ActiveFilter>("active");
  const [sort, setSort] = useState<ProductSort>("name");
  const [skip, setSkip] = useState(0);

  const [data, setData] = useState<ProductListResponse | null>(null);
  const [fields, setFields] = useState<ProductFieldDefinition[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);

  // null = closed, "new" = add form, otherwise the product being edited
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setSkip(0);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await listProducts(token, {
        q: debouncedSearch,
        active: FILTER_TO_PARAM[filter],
        sort,
        skip,
        limit: PAGE_SIZE,
      });
      setData(res);
    } catch (caught) {
      setLoadError(errorText(caught, "Could not load products."));
    } finally {
      setLoading(false);
    }
  }, [token, debouncedSearch, filter, sort, skip]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  // Active product fields drive the form's extra inputs. Loaded once; a field change in Settings reloads the page.
  useEffect(() => {
    listProductFields(token).then(setFields).catch(() => setFields([]));
  }, [token]);

  // Columns: the active fields the admin marked "show in list". Taken from the list response so every row lines up.
  const columns = data?.items[0]?.list_fields ?? [];
  const total = data?.total ?? 0;
  const pageFrom = total === 0 ? 0 : skip + 1;
  const pageTo = Math.min(skip + PAGE_SIZE, total);

  async function toggleActive(item: ProductListItem) {
    const nextActive = !item.is_active;
    if (!nextActive && !window.confirm(`Deactivate "${item.name}"? It stays on existing contacts but can't be added to new ones.`)) return;
    setBusyId(item.id);
    setToast(null);
    try {
      await updateProduct(token, item.id, { is_active: nextActive });
      setToast({ message: nextActive ? `"${item.name}" is active again.` : `"${item.name}" is deactivated.`, tone: "ok" });
      await load();
    } catch (caught) {
      setToast({ message: errorText(caught, "Could not change the product."), tone: "error" });
    } finally {
      setBusyId(null);
    }
  }

  async function openEdit(id: number) {
    setToast(null);
    try {
      setEditing(await getProduct(token, id));
    } catch (caught) {
      setToast({ message: errorText(caught, "Could not open the product."), tone: "error" });
    }
  }

  function handleSaved(saved: Product) {
    setToast({ message: editing === "new" ? `"${saved.name}" added.` : `"${saved.name}" saved.`, tone: "ok" });
    setEditing(null);
    void load();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-navy-500">{data ? <><span className="font-medium text-navy-800">{total.toLocaleString("en-IN")}</span> products</> : "Loading products…"}</p>
        {canManage && <Button variant="primary" onClick={() => setEditing("new")}>Add product</Button>}
      </div>

      {toast && <p role="status" className={`rounded-control border px-4 py-3 text-sm font-medium ${toast.tone === "ok" ? "border-brand-200 bg-brand-50 text-brand-800" : "border-danger-200 bg-danger-50 text-danger-600"}`}>{toast.message}</p>}

      <Card padded={false} accent className="overflow-visible">
        <div className="flex flex-col gap-2 border-b border-navy-100 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
          <Input aria-label="Search products" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or SKU" leading={<UiIcon name="search" className="size-4" />} wrapperClassName="w-full sm:w-72" />
          <SegmentedControl label="Status" value={filter} onValueChange={(value) => { setFilter(value as ActiveFilter); setSkip(0); }} options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "all", label: "All" }]} />
          <SelectMenu aria-label="Sort products" value={sort} onValueChange={(value) => { setSort(value as ProductSort); setSkip(0); }} options={SORT_OPTIONS} wrapperClassName="w-full sm:w-48" />
        </div>

        {loading && !data ? (
          <div aria-busy="true" aria-label="Loading products" className="divide-y divide-navy-100">
            {Array.from({ length: 6 }, (_, row) => <div key={row} className="flex items-center gap-4 px-5 py-3.5"><Skeleton className="h-4 w-44" /><Skeleton className="h-4 w-20" /><Skeleton className="ml-auto h-4 w-16" /></div>)}
          </div>
        ) : loadError && !data ? (
          <div className="p-4"><ErrorState title="Couldn't load products" description={loadError} onRetry={() => void load()} /></div>
        ) : data && data.items.length === 0 ? (
          <EmptyState
            icon="inbox"
            title={debouncedSearch ? "No products match your search" : filter === "inactive" ? "No inactive products" : "No products yet"}
            description={debouncedSearch ? "Try a different name or SKU." : undefined}
            action={canManage && !debouncedSearch && filter !== "inactive" ? <Button onClick={() => setEditing("new")}>Add the first product</Button> : undefined}
          />
        ) : data ? (
          <div className={`overflow-hidden rounded-b-card ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            <TableWrap>
              <Table className="min-w-[640px]">
                <THead>
                  <tr>
                    <Th>Name</Th>
                    <Th>SKU</Th>
                    <Th align="right">Price</Th>
                    <Th align="right">Offer</Th>
                    {columns.map((c) => <Th key={c.field_name}>{c.field_label}</Th>)}
                    <Th>Status</Th>
                    {canManage && <Th align="right"><span className="sr-only">Actions</span></Th>}
                  </tr>
                </THead>
                <tbody>
                  {data.items.map((item) => (
                    <Tr key={item.id}>
                      <Td className="font-medium text-navy-900">{item.name}</Td>
                      <Td className="text-navy-500">{item.sku || "—"}</Td>
                      <Td align="right" className="font-medium tabular-nums text-navy-900">{formatMoney(item.price)}</Td>
                      <Td align="right" className="tabular-nums text-navy-500">{formatMoney(item.offer_price)}</Td>
                      {item.list_fields.map((f) => <Td key={f.field_name}>{formatListValue(f.field_type, f.value)}</Td>)}
                      <Td><StatusPill tone={item.is_active ? "success" : "neutral"}>{item.is_active ? "Active" : "Inactive"}</StatusPill></Td>
                      {canManage && (
                        <Td align="right">
                          <div className="flex justify-end gap-2">
                            <Button size="sm" disabled={busyId === item.id} onClick={() => void openEdit(item.id)}>Edit</Button>
                            <Button size="sm" variant={item.is_active ? "danger" : "secondary"} disabled={busyId === item.id} onClick={() => void toggleActive(item)}>{item.is_active ? "Deactivate" : "Reactivate"}</Button>
                          </div>
                        </Td>
                      )}
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-100 px-3 py-3 sm:px-5">
              <p className="text-sm text-navy-500">Showing <span className="font-medium text-navy-800">{pageFrom}–{pageTo}</span> of <span className="font-medium text-navy-800">{total}</span></p>
              <div className="flex items-center gap-1 rounded-xl bg-navy-100/70 p-1 ring-1 ring-inset ring-navy-200/60">
                <button type="button" aria-label="Previous page" disabled={skip === 0 || loading} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))} className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
                </button>
                <button type="button" aria-label="Next page" disabled={skip + PAGE_SIZE >= total || loading} onClick={() => setSkip(skip + PAGE_SIZE)} className="flex size-9 items-center justify-center rounded-[10px] text-navy-600 transition-colors hover:bg-white hover:text-navy-900 hover:shadow-card disabled:pointer-events-none disabled:opacity-40 sm:size-8">
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Card>

      {editing !== null && canManage && (
        <ProductForm token={token} product={editing === "new" ? null : editing} fields={fields} onSaved={handleSaved} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
