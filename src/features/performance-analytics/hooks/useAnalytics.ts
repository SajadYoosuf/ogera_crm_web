"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getMyScorecard, getOverview, getScorecard } from "../api/performanceAnalytics";
import type { OverviewData, PeriodQuery, ScorecardData } from "../types";

type State<T> = { data: T | null; loading: boolean; error: string | null; retryable: boolean; reload: () => void };

/**
 * Shared loader: stale results are dropped, the last good data stays on screen while a reload runs,
 * and a retryable failure can be tried again with reload().
 */
function useLoader<T>(key: string, load: ((token: string) => Promise<T>) | null, loadId: unknown): State<T> {
  const { token } = useAuth();
  // Remember which request the data answers, so another employee's card never shows under a new name.
  const [loaded, setLoaded] = useState<{ id: unknown; data: T } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token || !load) return;
    let cancelled = false;
    // Started on the next tick so no state is set synchronously inside the effect.
    const timer = window.setTimeout(() => {
      setLoading(true);
      load(token)
        .then((d) => { if (!cancelled) { setLoaded({ id: loadId, data: d }); setError(null); setRetryable(false); } })
        .catch((e: unknown) => {
          if (cancelled) return;
          setError(e instanceof ApiError ? e.message : "Something went wrong.");
          setRetryable(e instanceof ApiError ? e.retryable : true);
        })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // `load` is rebuilt every render; `key` and `loadId` say when the request really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, key, loadId, reloadKey]);

  const data = loaded && loaded.id === loadId ? loaded.data : null;
  return { data, loading, error, retryable, reload: () => setReloadKey((n) => n + 1) };
}

const keyOf = (p: PeriodQuery) => `${p.period}|${p.from ?? ""}|${p.to ?? ""}`;

export function useOverview(period: PeriodQuery): State<OverviewData> {
  return useLoader(keyOf(period), (t) => getOverview(t, period), "overview");
}

/** employeeId "me" reads the signed-in employee's own card; a number reads that employee's card. */
export function useScorecard(employeeId: number | "me", period: PeriodQuery): State<ScorecardData> {
  return useLoader(
    keyOf(period),
    (t) => (employeeId === "me" ? getMyScorecard(t, period) : getScorecard(t, employeeId, period)),
    employeeId,
  );
}
