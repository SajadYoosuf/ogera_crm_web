"use client";

import { useMemo } from "react";
import type { PipelineContact } from "@/features/contacts/api/contacts";

/** Products attached to one contact: how many lines, and the sum of quantity × quoted unit price, in paise. */
export type ProductSummary = { count: number; totalCents: number };

/** Keyed by contact id. Built from the contact list response, so the board makes no extra requests. */
export type ProductSummaryMap = Map<number, ProductSummary>;

/**
 * Reads the product summary that GET /contacts returns on each row (products_count, products_total).
 * Money is turned into paise (integers) so the sums never drift by fractions of a rupee.
 */
export function usePipelineProductTotals(contacts: PipelineContact[]): ProductSummaryMap {
  return useMemo(() => {
    const map: ProductSummaryMap = new Map();
    for (const contact of contacts) {
      map.set(contact.id, {
        count: contact.products_count ?? 0,
        totalCents: Math.round(Number(contact.products_total ?? "0") * 100),
      });
    }
    return map;
  }, [contacts]);
}

/** Sums the product totals of the given contacts, in paise. */
export function sumProductCents(contacts: PipelineContact[], totals: ProductSummaryMap): number {
  return contacts.reduce((sum, contact) => sum + (totals.get(contact.id)?.totalCents ?? 0), 0);
}

/** Paise to a rupee number for formatRupees, e.g. 123456 → 1234.56. */
export function centsToRupees(cents: number): number {
  return cents / 100;
}
