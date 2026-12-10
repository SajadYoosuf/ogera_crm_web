"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { parsePeriod, serializePeriod } from "../query";
import type { PeriodQuery } from "../types";

/** The period lives in the URL (?period=7d or ?period=custom&from=&to=). Pages using this need a Suspense boundary. */
export function usePeriodParam(): [PeriodQuery, (next: PeriodQuery) => void, string] {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const raw = searchParams.toString();
  const period = useMemo(() => parsePeriod(new URLSearchParams(raw)), [raw]);
  const set = useCallback(
    (next: PeriodQuery) => {
      const qs = serializePeriod(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  // Carried onto links so drilling into an employee keeps the chosen period.
  const qs = serializePeriod(period);
  return [period, set, qs ? `?${qs}` : ""];
}
