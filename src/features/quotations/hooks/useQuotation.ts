"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getQuotation } from "../api/quotations";
import type { QuotationResponse } from "../types";

export function useQuotation(id: number | null) {
  const { token } = useAuth();
  const [data, setData] = useState<QuotationResponse | null>(null);
  const [loading, setLoading] = useState(id !== null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!token || id === null) { setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getQuotation(token, id)
      .then((r) => { if (!cancelled) setData(r); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load quotation"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, id, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { data, loading, error, reload };
}
