"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { getPerformanceData } from "../api/performance";
import type { PerformanceData, PerformancePeriodKey } from "../api/types";

export function usePerformance(period: PerformancePeriodKey, employeeId: number | null, range: { from: string; to: string } | null = null) {
  const { token } = useAuth();
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loadedFor, setLoadedFor] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { from = "", to = "" } = range ?? {};

  const reload = useCallback(async () => {
    if (!token) return;

    // Cancel any in-flight request.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    try {
      const result = await getPerformanceData(token, period, employeeId, controller.signal, from && to ? { from, to } : null);
      if (!controller.signal.aborted) {
        setData(result);
        setLoadedFor(employeeId);
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught : new Error("Could not load performance data."));
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [token, period, employeeId, from, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [reload]);

  return { data, loadedFor, isLoading, error, reload };
}
