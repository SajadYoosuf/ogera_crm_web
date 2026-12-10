"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";

export type ApiState<T> = { data: T | null; loading: boolean; error: string | null; retryable: boolean; forbidden: boolean; reload: () => void; replace: (data: T) => void };

/**
 * One loader for every Employee Analytics call. Stale answers are dropped, the last good data stays on screen
 * while a reload runs, and data from another `key` (another employee, another period) is never shown under the new one.
 * Pass load = null to wait (for example until a list of ids is chosen).
 */
export function useApi<T>(key: string, load: ((token: string) => Promise<T>) | null): ApiState<T> {
  const { token } = useAuth();
  const [loaded, setLoaded] = useState<{ key: string; data: T } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryable, setRetryable] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const waiting = !load;

  useEffect(() => {
    if (!token || waiting) return;
    let cancelled = false;
    // Started on the next tick so no state is set synchronously inside the effect.
    const timer = window.setTimeout(() => {
      setLoading(true);
      load!(token)
        .then((d) => { if (!cancelled) { setLoaded({ key, data: d }); setError(null); setForbidden(false); } })
        .catch((e: unknown) => {
          if (cancelled) return;
          setError(e instanceof ApiError ? e.message : "Something went wrong.");
          setRetryable(e instanceof ApiError ? e.retryable : true);
          setForbidden(e instanceof ApiError && e.kind === "forbidden");
        })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 0);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // `load` is rebuilt on every render; `key` says when the request really changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, key, waiting, reloadKey]);

  const data = loaded && loaded.key === key ? loaded.data : null;
  return { data, loading: loading && !data, error, retryable, forbidden, reload: () => setReloadKey((n) => n + 1),
    // For a save whose reply already holds the new data, so it is not asked for twice.
    replace: (next: T) => setLoaded({ key, data: next }) };
}
