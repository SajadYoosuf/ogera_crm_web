"use client";

/**
 * useSalesTotals — what was sold, collected and is still owed in the chosen dates.
 *
 * The dashboard summary has no money in it, so this adds the sales list's rows (the server already limits it to
 * what the person may see: everyone's for admin and manager, their own for staff). It reads up to MAX_PAGES pages
 * of 100 and says so when there are more, rather than showing a total that looks complete and is not.
 * If the person may not see sales, or the call fails, there are simply no totals and the strip is not drawn.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listSales } from "@/features/sales/api/sales";

export type SalesTotals = {
  /** Rupees, cancelled orders left out. */
  sold: number;
  collected: number;
  outstanding: number;
  orders: number;
  /** True when there were more sales than were read, so the figures are a lower bound. */
  partial: boolean;
  /** How many sales the server has in these dates (cancelled included). */
  available: number;
};

const PAGE = 100;
const MAX_PAGES = 5;
const paise = (value: string) => Math.round(Number(value) * 100) || 0;

/** Totals; `undefined` while the first load is running; `null` when there are none to show (not allowed, or the call failed). */
export function useSalesTotals(from: string | undefined, to: string | undefined, enabled: boolean): SalesTotals | null | undefined {
  const { token } = useAuth();
  const [result, setResult] = useState<{ key: string; totals: SalesTotals | null } | null>(null);
  const key = `${from}|${to}`;

  useEffect(() => {
    if (!token || !enabled || !from || !to) return;
    let stale = false;
    (async () => {
      let sold = 0, collected = 0, outstanding = 0, orders = 0, read = 0, available = 0;
      try {
        for (let page = 1; page <= MAX_PAGES; page++) {
          const res = await listSales(token, { from, to, limit: PAGE, page });
          available = res.total;
          read += res.items.length;
          for (const sale of res.items) {
            if (sale.order_status === "cancelled") continue;
            orders += 1;
            sold += paise(sale.total_amount);
            collected += paise(sale.paid_amount);
            outstanding += paise(sale.balance_due);
          }
          if (res.items.length < PAGE || read >= res.total) break;
        }
        if (!stale) setResult({ key, totals: { sold: sold / 100, collected: collected / 100, outstanding: outstanding / 100, orders, partial: read < available, available } });
      } catch {
        if (!stale) setResult({ key, totals: null });
      }
    })();
    return () => { stale = true; };
  }, [token, enabled, from, to, key]);

  // Keep the last figures while a new range loads, but never show figures for a different person's scope.
  if (!enabled || !token) return null;
  return result ? result.totals : undefined;
}
