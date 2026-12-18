"use client";

/** Loads one page of the Lead Report (and the status list for the filter) for the filters held in the URL. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listLeadStatuses, type LeadStatusOption } from "@/features/leads/api/leads";
import { getLeadReport } from "../api/reports";
import { parseReportState, REPORT_PAGE_SIZE, serializeReportState, toFilters, type ReportUrlState } from "../query";
import type { LeadReportResponse } from "../types";

export function useLeadReport() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseReportState(new URLSearchParams(searchParams.toString())), [searchParams]);

  // The last finished request, tagged with the request it answered. `loading` is derived from it, so the
  // effect below never has to set state before it starts.
  const [result, setResult] = useState<{ key: string; data: LeadReportResponse | null; error: ApiError | null }>({ key: "", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [statuses, setStatuses] = useState<LeadStatusOption[]>([]);

  const update = useCallback(
    (patch: Partial<ReportUrlState>) => {
      // Changing any filter returns to page 1; changing only the page keeps the filters.
      const next: ReportUrlState = { ...state, ...patch, page: patch.page ?? 1 };
      router.replace(`${pathname}?${serializeReportState(next).toString()}`, { scroll: false });
    },
    [state, pathname, router],
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    listLeadStatuses(token)
      .then((rows) => { if (!cancelled) setStatuses(rows); })
      .catch(() => { /* The filter just lists "All statuses" until the next visit; the report itself does not need it. */ });
    return () => { cancelled = true; };
  }, [token]);

  const requestKey = `${reloadKey}|${JSON.stringify(state)}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getLeadReport(token, toFilters(state), { skip: (state.page - 1) * REPORT_PAGE_SIZE, limit: REPORT_PAGE_SIZE })
      .then((report) => { if (!cancelled) setResult({ key: requestKey, data: report, error: null }); })
      .catch((e: unknown) => {
        if (cancelled) return;
        const error = e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong. Please try again.");
        // Keep the last good report on screen under the error banner.
        setResult((previous) => ({ key: requestKey, data: previous.data, error }));
      });
    return () => { cancelled = true; };
  }, [token, state, reloadKey, requestKey]);

  const { data, error } = result;
  const loading = result.key !== requestKey;
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const pages = data ? Math.max(1, Math.ceil(data.total / REPORT_PAGE_SIZE)) : 1;

  return { state, update, data, error, loading, reload, statuses, pages };
}
