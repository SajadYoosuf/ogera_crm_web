/**
 * Products attached to a contact (backend routes/contact_products.py, Phase 6).
 *
 * GET    /contacts/{id}/products                 any signed-in employee
 * POST   /contacts/{id}/products                 attach (201), or update an existing line (200)
 * PATCH  /contacts/{id}/products/{product_id}    change quantity or notes
 * DELETE /contacts/{id}/products/{product_id}    detach (204)
 *
 * Writes follow the same rule as logging on a contact; the server answers 403 when the employee may not.
 * Money and quantity come back as strings (Decimal), so they are kept as strings here.
 */

import { apiCall, ApiError } from "@/lib/api/auth";

export type ContactProductLine = {
  id: number;
  contact_id: number;
  product_id: number;
  quantity: string;
  notes: string | null;
  /** Effective unit price when the product was first attached. Later price changes do not change it. */
  unit_price_snapshot: string;
  added_by: number | null;
  added_at: string | null;
  product_name: string;
  product_sku: string | null;
  product_is_active: boolean;
};

export type ContactProductInput = {
  product_id: number;
  quantity: string;
  notes?: string | null;
};

/** A product chosen on the Add contact form. Held in the form until the contact is saved, then attached. */
export type StagedProduct = {
  product_id: number;
  product_name: string;
  product_sku: string | null;
  /** Offer price if set, otherwise list price, as the server would snapshot it. Display only. */
  unit_price: string;
  quantity: string;
  notes: string | null;
};

export type ContactProductUpdate = {
  quantity?: string;
  notes?: string | null;
};

/**
 * Checks a quantity typed by the user: a number above zero with at most two decimals.
 * Returns the cleaned string to send, or null when it is not valid.
 */
export function parseQuantity(raw: string): string | null {
  const value = raw.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return null;
  if (Number(value) <= 0) return null;
  return value;
}

/** A plain sentence for any error thrown by these calls. */
export function contactProductErrorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

export const listContactProducts = (token: string, contactId: number): Promise<ContactProductLine[]> =>
  apiCall<ContactProductLine[]>(token, "GET", `/contacts/${contactId}/products`);

export const attachContactProduct = (token: string, contactId: number, input: ContactProductInput): Promise<ContactProductLine> =>
  apiCall<ContactProductLine>(token, "POST", `/contacts/${contactId}/products`, input);

export const updateContactProduct = (token: string, contactId: number, productId: number, patch: ContactProductUpdate): Promise<ContactProductLine> =>
  apiCall<ContactProductLine>(token, "PATCH", `/contacts/${contactId}/products/${productId}`, patch);

export const detachContactProduct = (token: string, contactId: number, productId: number): Promise<void> =>
  apiCall<void>(token, "DELETE", `/contacts/${contactId}/products/${productId}`);
