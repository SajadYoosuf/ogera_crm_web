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
import { ErrorBlock, Icon, Spinner, Toast, accentButton, errorText, icons, secondaryButton } from "@/components/settings/ui";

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
  return Number.isNaN(n) ? value : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0AC]">
            <Icon className="h-4 w-4"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></Icon>
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or SKU"
            aria-label="Search products"
            className="h-10 w-full rounded-[8px] border border-[#D8DAE0] bg-white pl-9 pr-3 text-sm text-[#1A1C21] placeholder:text-[#9AA0AC] focus:border-[#0E4D3A] focus:outline-none focus:ring-2 focus:ring-[#0E4D3A]/20"
          />
        </div>
        <select
          value={filter}
          aria-label="Filter by status"
          onChange={(e) => {
            setFilter(e.target.value as ActiveFilter);
            setSkip(0);
          }}
          className="h-10 w-auto rounded-[8px] border border-[#D8DAE0] bg-white px-3 text-sm text-[#3A3E4A] focus:border-[#0E4D3A] focus:outline-none"
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </select>
        <select
          value={sort}
          aria-label="Sort products"
          onChange={(e) => {
            setSort(e.target.value as ProductSort);
            setSkip(0);
          }}
          className="h-10 w-auto rounded-[8px] border border-[#D8DAE0] bg-white px-3 text-sm text-[#3A3E4A] focus:border-[#0E4D3A] focus:outline-none"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {canManage && (
          <button type="button" onClick={() => setEditing("new")} className={accentButton}>
            <Icon>{icons.plus}</Icon> Add product
          </button>
        )}
      </div>

      {toast && <Toast message={toast.message} tone={toast.tone} />}

      {loading && !data ? (
        <Spinner />
      ) : loadError && !data ? (
        <ErrorBlock message={loadError} onRetry={() => void load()} />
      ) : data && data.items.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-[#D8DAE0] bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#3A3E4A]">
            {debouncedSearch ? "No products match your search." : filter === "inactive" ? "No inactive products." : "No products yet."}
          </p>
          {canManage && !debouncedSearch && filter !== "inactive" && (
            <button type="button" onClick={() => setEditing("new")} className={`${secondaryButton} mt-4`}>
              Add the first product
            </button>
          )}
        </div>
      ) : data ? (
        <div className={`overflow-hidden rounded-[14px] border border-[#E5E7EA] bg-white ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-[#F7F8FA] text-xs font-semibold uppercase tracking-wide text-[#6B7080]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Offer</th>
                  {columns.map((c) => (
                    <th key={c.field_name} className="px-4 py-3">{c.field_label}</th>
                  ))}
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right"><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF0F3]">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFBFC]">
                    <td className="px-4 py-3 font-semibold text-[#1A1C21]">{item.name}</td>
                    <td className="px-4 py-3 text-[#6B7080]">{item.sku || "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#1A1C21]">{formatMoney(item.price)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-[#6B7080]">{formatMoney(item.offer_price)}</td>
                    {item.list_fields.map((f) => (
                      <td key={f.field_name} className="px-4 py-3 text-[#3A3E4A]">{formatListValue(f.field_type, f.value)}</td>
                    ))}
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${item.is_active ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`}>
                        {item.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => void openEdit(item.id)} disabled={busyId === item.id} className={secondaryButton}>
                            <Icon className="h-3.5 w-3.5">{icons.pencil}</Icon> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(item)}
                            disabled={busyId === item.id}
                            className={`${secondaryButton} ${item.is_active ? "text-rose-700 hover:text-rose-800" : ""}`}
                          >
                            {item.is_active ? "Deactivate" : "Reactivate"}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#E5E7EA] px-4 py-3 text-xs text-[#6B7080]">
            <span>{total === 0 ? "No results" : `${pageFrom}–${pageTo} of ${total}`}</span>
            <div className="flex gap-2">
              <button type="button" disabled={skip === 0 || loading} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))} className={secondaryButton}>
                Previous
              </button>
              <button type="button" disabled={skip + PAGE_SIZE >= total || loading} onClick={() => setSkip(skip + PAGE_SIZE)} className={secondaryButton}>
                Next
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editing !== null && canManage && (
        <ProductForm
          token={token}
          product={editing === "new" ? null : editing}
          fields={fields}
          onSaved={handleSaved}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
