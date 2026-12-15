"use client";

/**
 * The invoice register's data and state: filters and paging live in the URL (query.ts), the list and the
 * summary tiles come from one call to GET /invoices, and the branch list is loaded for admin and manager only.
 * Same shape as features/sales/hooks/useSalesRegister.ts.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import { listBranches, type BranchOption } from "@/features/contacts/api/contacts";
import { listInvoices } from "../api/invoices";
import { hasInvoiceFilters, parseInvoicesQuery, serializeInvoicesQuery, toApiQuery, type InvoicesUrlState } from "../query";
import type { InvoiceListResponse } from "../types";

const SEARCH_DELAY_MS = 300;

export function useInvoicesRegister() {
  const { token, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const state = useMemo(() => parseInvoicesQuery(new URLSearchParams(searchParams.toString())), [searchParams]);
  const forHeads = isHeadRole(user?.role);

  const [data, setData] = useState<InvoiceListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [searchText, setSearchText] = useState(state.q);

  /** Writes a change to the URL. Changing any filter returns to page 1 unless the caller says otherwise. */
  const update = useCallback(
    (patch: Partial<InvoicesUrlState>, { resetPage = true }: { resetPage?: boolean } = {}) => {
      const next: InvoicesUrlState = { ...state, ...patch, page: resetPage ? 1 : (patch.page ?? state.page) };
      const qs = serializeInvoicesQuery(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [state, pathname, router],
  );

  // Keep the latest update() and state for the debounce timer, so the timer does not restart on every render.
  const updateRef = useRef(update);
  const stateRef = useRef(state);
  useEffect(() => {
    updateRef.current = update;
    stateRef.current = state;
  });

  // Search as you type: after a short pause, write the text to the URL (and go back to page 1).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const term = searchText.trim();
      if (term !== stateRef.current.q) updateRef.current({ q: term });
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  // Back and forward change the URL's q; show that in the box. Adjusted during render, not in an effect.
  const [syncedQ, setSyncedQ] = useState(state.q);
  if (state.q !== syncedQ) {
    setSyncedQ(state.q);
    if (state.q !== searchText.trim()) setSearchText(state.q);
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listInvoices(token, toApiQuery(state, forHeads))
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Invoices could not be loaded.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // `state` changes identity only when the URL changes.
  }, [token, state, forHeads, reloadKey]);

  useEffect(() => {
    if (!token || !forHeads) return;
    let cancelled = false;
    listBranches(token)
      .then((list) => {
        if (!cancelled) setBranches(list.filter((branch) => branch.is_active));
      })
      .catch(() => {
        // The filter just has no options; the list still works.
      });
    return () => {
      cancelled = true;
    };
  }, [token, forHeads]);

  const reload = useCallback(() => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  const clearFilters = useCallback(() => {
    setSearchText("");
    router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  return {
    state,
    data,
    error,
    loading,
    reload,
    update,
    searchText,
    setSearchText,
    forHeads,
    branches,
    hasFilters: hasInvoiceFilters(state),
    clearFilters,
  };
}
