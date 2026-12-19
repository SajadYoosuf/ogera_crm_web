"use client";

/**
 * The sales register's data and state: the filters and paging live in the URL (query.ts),
 * the list is loaded from GET /sales, and the branch list is loaded for admin and manager only.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { isHeadRole } from "@/lib/shared/roles";
import { listBranches, type BranchOption } from "@/features/contacts/api/contacts";
import { listSales } from "../api/sales";
import {
  hasSalesFilters,
  parseSalesState,
  serializeSalesState,
  toApiQuery,
  type SalesUrlState,
} from "../query";
import type { SaleListResponse } from "../types";

const SEARCH_DELAY_MS = 300;

export function useSalesRegister() {
  const { token, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const state = useMemo(() => parseSalesState(new URLSearchParams(searchParams.toString())), [searchParams]);
  const forHeads = isHeadRole(user?.role);

  const [data, setData] = useState<SaleListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  // The search box text is held here and written to the URL after a short pause.
  const [searchText, setSearchText] = useState(state.q);

  /** Writes a change to the URL. Changing any filter returns to page 1 unless the caller says otherwise. */
  const update = useCallback(
    (patch: Partial<SalesUrlState>, { resetPage = true }: { resetPage?: boolean } = {}) => {
      const next: SalesUrlState = { ...state, ...patch, page: resetPage ? 1 : (patch.page ?? state.page) };
      const qs = serializeSalesState(next).toString();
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

  // Back and forward buttons change the URL's q; show that in the box. Adjusted during render, not in an effect.
  const [syncedQ, setSyncedQ] = useState(state.q);
  if (state.q !== syncedQ) {
    setSyncedQ(state.q);
    if (state.q !== searchText.trim()) setSearchText(state.q);
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listSales(token, toApiQuery(state, forHeads))
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Sales could not be loaded.");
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
    update({ q: "", order_status: undefined, payment_status: undefined, source: undefined, branch_id: undefined, from: undefined, to: undefined });
  }, [update]);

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
    hasFilters: hasSalesFilters(state),
    clearFilters,
  };
}
