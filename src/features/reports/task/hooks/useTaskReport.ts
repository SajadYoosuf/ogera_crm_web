"use client";

/** Loads one page of the Task Report for the filters held in the URL. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getTaskReport } from "../api";
import { parseTaskState, serializeTaskState, TASK_PAGE_SIZE, toTaskFilters, type TaskUrlState } from "../query";
import type { TaskReportResponse } from "../types";

export function useTaskReport() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseTaskState(new URLSearchParams(searchParams.toString())), [searchParams]);

  // The last finished request, tagged with the request it answered. `loading` is derived from it.
  const [result, setResult] = useState<{ key: string; data: TaskReportResponse | null; error: ApiError | null }>({ key: "", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  const update = useCallback(
    (patch: Partial<TaskUrlState>) => {
      // Changing any filter returns to page 1; changing only the page keeps the filters.
      const next: TaskUrlState = { ...state, ...patch, page: patch.page ?? 1 };
      router.replace(`${pathname}?${serializeTaskState(next).toString()}`, { scroll: false });
    },
    [state, pathname, router],
  );

  const requestKey = `${reloadKey}|${JSON.stringify(state)}`;

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    getTaskReport(token, toTaskFilters(state), { skip: (state.page - 1) * TASK_PAGE_SIZE, limit: TASK_PAGE_SIZE })
      .then((report) => { if (!cancelled) setResult({ key: requestKey, data: report, error: null }); })
      .catch((e: unknown) => {
        if (cancelled) return;
        const error = e instanceof ApiError ? e : new ApiError("unknown", "Something went wrong. Please try again.");
        setResult((previous) => ({ key: requestKey, data: previous.data, error }));
      });
    return () => { cancelled = true; };
  }, [token, state, reloadKey, requestKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const { data, error } = result;
  const loading = result.key !== requestKey;
  const pages = data ? Math.max(1, Math.ceil(data.total / TASK_PAGE_SIZE)) : 1;

  return { state, update, data, error, loading, reload, pages };
}
