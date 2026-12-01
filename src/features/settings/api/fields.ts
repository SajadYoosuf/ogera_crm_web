/**
 * Product field definition API (routes/product_field_definitions.py).
 * Contact fields keep their own API in contactFieldsSettings.ts.
 *
 * A field's key (field_name) and type are fixed once created. Only label, options,
 * required, order, show-in-list and active can change.
 */

import { apiCall } from "@/lib/api/auth";

export type ProductFieldType = "text" | "dropdown" | "number" | "boolean";

export const PRODUCT_FIELD_TYPE_LABELS: Record<ProductFieldType, string> = {
  text: "Text",
  number: "Number",
  boolean: "Yes / No",
  dropdown: "Dropdown",
};

export type ProductFieldDefinition = {
  id: number;
  field_name: string;
  field_label: string;
  field_type: ProductFieldType;
  options: string[] | null;
  is_required: boolean;
  sort_order: number;
  show_in_list: boolean;
  is_active: boolean;
};

export type ProductFieldCreate = {
  field_name: string;
  field_label: string;
  field_type: ProductFieldType;
  options?: string[];
  is_required?: boolean;
  sort_order?: number;
  show_in_list?: boolean;
};

export type ProductFieldUpdate = {
  field_label?: string;
  options?: string[];
  is_required?: boolean;
  sort_order?: number;
  show_in_list?: boolean;
  is_active?: boolean;
};

/** Active definitions only (any signed-in employee). Used to build the product form. */
export const listProductFields = (token: string): Promise<ProductFieldDefinition[]> =>
  apiCall<ProductFieldDefinition[]>(token, "GET", "/product-field-definitions");

/** Every definition, including inactive ones (admin and manager). Used by Settings. */
export const listAllProductFields = (token: string): Promise<ProductFieldDefinition[]> =>
  apiCall<ProductFieldDefinition[]>(token, "GET", "/product-field-definitions/all");

export const createProductField = (token: string, body: ProductFieldCreate): Promise<ProductFieldDefinition> =>
  apiCall<ProductFieldDefinition>(token, "POST", "/product-field-definitions", body);

export const updateProductField = (
  token: string,
  id: number,
  patch: ProductFieldUpdate,
): Promise<ProductFieldDefinition> =>
  apiCall<ProductFieldDefinition>(token, "PATCH", `/product-field-definitions/by-id/${id}`, patch);

/**
 * Builds a snake_case key from a label: "Capacity (litres)" → "capacity_litres".
 * A clash with an existing key gets a number: "capacity_litres_2". Starts with a letter or underscore, as the server requires.
 */
export function makeFieldKey(label: string, taken: string[]): string {
  let base = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 45);
  if (!base) base = "field";
  if (/^[0-9]/.test(base)) base = `f_${base}`;

  const used = new Set(taken);
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}_${n}`;
  return key;
}
