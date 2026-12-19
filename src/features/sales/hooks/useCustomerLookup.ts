"use client";

/**
 * Looks up the customer for a typed phone number, 300 ms after the user stops typing.
 * Stale answers are ignored: a result only counts for the phone it was asked for.
 */

import { useEffect, useState } from "react";
import { lookupCustomer } from "../api/sales";
import type { CustomerLookup } from "../types";

export const LOOKUP_DELAY_MS = 300;
const MIN_DIGITS = 7;

type LookupState = {
  phone: string;
  status: "done" | "error";
  result: CustomerLookup | null;
  error: string | null;
};

export type CustomerLookupView =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "error"; error: string }
  | { status: "done"; result: CustomerLookup };

/** `phone` must already be normalised (no spaces or dashes). `refreshKey` forces a new lookup. */
export function useCustomerLookup(token: string | null, phone: string, refreshKey: number): CustomerLookupView {
  const [state, setState] = useState<LookupState | null>(null);
  const enabled = Boolean(token) && phone.replace(/\D/g, "").length >= MIN_DIGITS;

  useEffect(() => {
    if (!token || phone.replace(/\D/g, "").length < MIN_DIGITS) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      lookupCustomer(token, phone)
        .then((result) => {
          if (!cancelled) setState({ phone, status: "done", result, error: null });
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setState({
              phone,
              status: "error",
              result: null,
              error: err instanceof Error ? err.message : "Could not look up this number.",
            });
          }
        });
    }, LOOKUP_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, phone, refreshKey]);

  if (!enabled) return { status: "idle" };
  const current = state && state.phone === phone ? state : null;
  if (!current) return { status: "searching" };
  if (current.status === "error") return { status: "error", error: current.error ?? "Could not look up this number." };
  return { status: "done", result: current.result as CustomerLookup };
}
