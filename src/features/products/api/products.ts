/**
 * Product catalogue API (Phase 6 backend, routes/products.py).
 * Staff may read. Admin and manager may add and change. There is no delete: deactivate with is_active=false.
 * Money comes back as a string (Decimal), so it is kept as a string here.
 */

import { apiCall } from "@/lib/api/auth";

export type ProductData = Record<string, string | number | boolean>;

export type Product = {
  id: number;
  name: string;
  price: string;
  offer_price: string | null;
  sku: string | null;
  description: string | null;
  /** Optional GST defaults, decimal string such as "18.00". */
  gst_rate?: string | null;
  hsn_code?: string | null;
  is_active: boolean;
  data: ProductData;
  created_by: number | null;
  created_at: string | null;
  updated_at: string | null;
  updated_by: number | null;
};

export type ProductListField = {
  field_name: string;
  field_label: string;
  field_type: string;
  value: string | number | boolean | null;
};

export type ProductListItem = {
  id: number;
  name: string;
  price: string;
  offer_price: string | null;
  sku: string | null;
  is_active: boolean;
  list_fields: ProductListField[];
};

export type ProductListResponse = {
  items: ProductListItem[];
  total: number;
  skip: number;
  limit: number;
};

export type ProductSort = "name" | "price_asc" | "price_desc" | "updated_desc";

export type ProductListParams = {
  q?: string;
  /** true = active only, false = inactive only, undefined = all */
  active?: boolean;
  sort?: ProductSort;
  skip?: number;
  limit?: number;
};

export type ProductCreate = {
  name: string;
  price: string;
  offer_price?: string | null;
  sku?: string | null;
  description?: string | null;
  gst_rate?: string | null;
  hsn_code?: string | null;
  is_active?: boolean;
  data?: ProductData;
};

export type ProductUpdate = Partial<ProductCreate>;

export function listProducts(token: string, params: ProductListParams = {}): Promise<ProductListResponse> {
  const query = new URLSearchParams();
  const term = params.q?.trim();
  if (term) query.set("q", term);
  if (params.active !== undefined) query.set("active", String(params.active));
  if (params.sort) query.set("sort", params.sort);
  query.set("skip", String(params.skip ?? 0));
  query.set("limit", String(params.limit ?? 50));
  return apiCall<ProductListResponse>(token, "GET", `/products?${query.toString()}`);
}

export const getProduct = (token: string, id: number): Promise<Product> =>
  apiCall<Product>(token, "GET", `/products/${id}`);

export const createProduct = (token: string, body: ProductCreate): Promise<Product> =>
  apiCall<Product>(token, "POST", "/products", body);

export const updateProduct = (token: string, id: number, patch: ProductUpdate): Promise<Product> =>
  apiCall<Product>(token, "PATCH", `/products/${id}`, patch);
