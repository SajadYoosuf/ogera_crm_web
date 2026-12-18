"use client";

/** Loads one page of the Revenue Report for the filters held in the URL. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getRevenueReport } from "../api";
import { parseRevenueState, REVENUE_PAGE_SIZE, serializeRevenueState, toRevenueFilters, type RevenueUrlState } from "../query";
import type { RevenueReportResponse } from "../types";

export function useRevenueReport() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseRevenueState(new URLSearchParams(searchParams.toString())), [searchParams]);

  // The last finished request, tagged with the request it answered. `loading` is derived from it, so the
  // effect never has to set state before it starts.
  const [result, setResult] = useState<{ key: string; data: RevenueReportResponse | null; error: ApiError | null }>({ key: "", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  const update = useCallback(
    (patch: Partial<RevenueUrlState>) => {
      // Changing any filter returns to page 1; changing only the page keeps the filters.
      const next: RevenueUrlState = { ...state, ...patch, page: patch.page ?? 1 };
      router.replace(`${pathname}?${serializeRevenueState(next).toString()}`, { scroll: false });
    },
    [state, pathname, router],
  );

  const requestKey = `${reloadKey}|${JSON.stringify(state)}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getRevenueReport(token, toRevenueFilters(state), { skip: (state.page - 1) * REVENUE_PAGE_SIZE, limit: REVENUE_PAGE_SIZE })
      .then((report) => { if (!cancelled) setResult({ key: requestKey, data: report, error: null }); })
      .catch((e: unknown) => {
        if (cancelled) return;
        const error = e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong. Please try again.");
        // Keep the last good report on screen under the error banner.
        setResult((previous) => ({ key: requestKey, data: previous.data, error }));
      });
    return () => { cancelled = true; };
  }, [token, state, reloadKey, requestKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const { data, error } = result;
  const loading = result.key !== requestKey;
  const pages = data ? Math.max(1, Math.ceil(data.total / REVENUE_PAGE_SIZE)) : 1;

  return { state, update, data, error, loading, reload, pages };
}
