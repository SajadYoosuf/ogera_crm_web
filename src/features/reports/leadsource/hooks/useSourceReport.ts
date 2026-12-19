"use client";

/** Loads the Lead Source Report for the filters held in the URL. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getSourceReport } from "../api";
import { parseSourceState, serializeSourceState } from "../query";
import type { SourceFilters, SourceReportResponse } from "../types";

export function useSourceReport() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseSourceState(new URLSearchParams(searchParams.toString())), [searchParams]);

  // `loading` is derived from the request key so the effect never sets state before it starts.
  const [result, setResult] = useState<{ key: string; data: SourceReportResponse | null; error: ApiError | null }>({ key: "", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  const update = useCallback(
    (patch: Partial<SourceFilters>) => {
      router.replace(`${pathname}?${serializeSourceState({ ...state, ...patch }).toString()}`, { scroll: false });
    },
    [state, pathname, router],
  );

  const requestKey = `${reloadKey}|${JSON.stringify(state)}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getSourceReport(token, state)
      .then((report) => { if (!cancelled) setResult({ key: requestKey, data: report, error: null }); })
      .catch((e: unknown) => {
        if (cancelled) return;
        const error = e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong. Please try again.");
        setResult((previous) => ({ key: requestKey, data: previous.data, error }));
      });
    return () => { cancelled = true; };
  }, [token, state, reloadKey, requestKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { state, update, data: result.data, error: result.error, loading: result.key !== requestKey, reload };
}
