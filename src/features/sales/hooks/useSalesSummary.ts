"use client";

/**
 * Data for the Sales dashboard: every sale in the chosen period and in the period before it,
 * read from GET /sales page by page (100 a page, pages fetched in parallel) and added up in summary.ts.
 *
 * Only the period and the branch narrow the dashboard; the list's other filters (status, source,
 * search) do not, so the numbers stay a picture of the whole period. The server still decides which
 * sales each person may see, so staff get their own figures.
 */

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { todayIst } from "@/components/ui";
import { listSales } from "../api/sales";
import type { SaleListItem } from "../types";
import {
  buildTrend,
  previousPeriod,
  resolvePeriod,
  sumSales,
  type SalesTotals,
  type SummaryPeriod,
  type TrendPoint,
} from "../summary";

const PAGE = 100;
/** At most this many pages per period (5,000 sales); beyond that the figures say they are partial. */
const MAX_PAGES = 50;

type Range = { from: string; to: string };

async function loadPeriod(token: string, range: Range, branchId: number | undefined): Promise<{ rows: SaleListItem[]; complete: boolean }> {
  const query = { from: range.from, to: range.to, branch_id: branchId, sort_by: "sold_at" as const, sort_dir: "desc" as const, limit: PAGE };
  const first = await listSales(token, { ...query, page: 1 });
  const pages = Math.min(MAX_PAGES, Math.ceil(first.total / PAGE));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => listSales(token, { ...query, page: index + 2 })));
  const rows = [first, ...rest].flatMap((page) => page.items);
  return { rows, complete: rows.length >= first.total };
}

export type SalesSummaryData = {
  period: SummaryPeriod;
  current: SalesTotals;
  previous: SalesTotals;
  trend: TrendPoint[];
  /** False when the period had more sales than the dashboard reads. */
  complete: boolean;
};

export function useSalesSummary({ from, to, branchId, reloadKey = 0 }: { from?: string; to?: string; branchId?: number; reloadKey?: number }) {
  const { token } = useAuth();
  const period = useMemo(() => resolvePeriod(from, to, todayIst()), [from, to]);
  const [data, setData] = useState<SalesSummaryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      const before = previousPeriod(period);
      Promise.all([loadPeriod(token, period, branchId), loadPeriod(token, before, branchId)])
        .then(([now, then]) => {
          if (cancelled) return;
          setData({
            period,
            current: sumSales(now.rows),
            previous: sumSales(then.rows),
            trend: buildTrend(now.rows, period),
            complete: now.complete,
          });
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(err instanceof Error ? err.message : "The summary could not be loaded.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [token, period, branchId, reloadKey]);

  return { data, error, loading, period };
}
