"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { parsePeriod, serializePeriod } from "@/features/performance-analytics/query";
import type { PeriodQuery } from "@/features/performance-analytics/types";

/**
 * Period and the other view choices (tab, metric, ids, month) all live in the URL, so a link reproduces the exact view.
 * Pages using this need a Suspense boundary.
 */
export function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams.toString();
  const params = useMemo(() => new URLSearchParams(raw), [raw]);
  const period = useMemo(() => parsePeriod(params), [params]);

  const write = useCallback((next: URLSearchParams) => {
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [router, pathname]);

  const setPeriod = useCallback((next: PeriodQuery) => {
    const out = new URLSearchParams(raw);
    for (const k of ["period", "from", "to"]) out.delete(k);
    new URLSearchParams(serializePeriod(next)).forEach((v, k) => out.set(k, v));
    write(out);
  }, [raw, write]);

  const set = useCallback((name: string, value: string | null) => {
    const out = new URLSearchParams(raw);
    if (value === null || value === "") out.delete(name); else out.set(name, value);
    write(out);
  }, [raw, write]);

  /** Several choices at once; separate `set` calls in one click would overwrite each other. */
  const setMany = useCallback((changes: Record<string, string | null>) => {
    const out = new URLSearchParams(raw);
    for (const [name, value] of Object.entries(changes)) if (value === null || value === "") out.delete(name); else out.set(name, value);
    write(out);
  }, [raw, write]);

  /** The period part only, ready to append to a link so a drill-down keeps the chosen range. */
  const carry = useMemo(() => { const qs = serializePeriod(period); return qs ? `?${qs}` : ""; }, [period]);

  return { params, period, setPeriod, get: (name: string) => params.get(name), set, setMany, carry };
}
