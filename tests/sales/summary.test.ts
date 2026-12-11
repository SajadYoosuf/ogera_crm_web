import { describe, expect, it } from "vitest";
import {
  buildTrend,
  istDay,
  percentChange,
  periodDays,
  periodLabel,
  previousPeriod,
  resolvePeriod,
  sumSales,
} from "@/features/sales/summary";
import type { SaleListItem } from "@/features/sales/types";

function sale(over: Partial<SaleListItem>): SaleListItem {
  return {
    id: 1,
    sale_no: "S-1",
    sold_at: "2026-12-05T06:00:00Z",
    source: "direct",
    order_status: "placed",
    customer: { id: 1, name: "A", phone: "1" },
    branch: { id: 1, name: "Calicut" },
    created_by: { id: 1, name: "B" },
    items_summary: "",
    item_count: 1,
    total_amount: "1000.00",
    paid_amount: "0.00",
    balance_due: "1000.00",
    payment_status: "unpaid",
    cancel_reason: null,
    ...over,
  };
}

describe("sales dashboard period", () => {
  it("falls back to this month so far when no dates are chosen", () => {
    expect(resolvePeriod(undefined, undefined, "2026-12-11")).toEqual({ from: "2026-12-01", to: "2026-12-11", isDefault: true });
  });

  it("uses the chosen dates, and reads a reversed range the right way round", () => {
    expect(resolvePeriod("2026-11-01", "2026-11-30", "2026-12-11")).toEqual({ from: "2026-11-01", to: "2026-11-30", isDefault: false });
    expect(resolvePeriod("2026-11-30", "2026-11-01", "2026-12-11")).toEqual({ from: "2026-11-01", to: "2026-11-30", isDefault: false });
    expect(resolvePeriod("2026-11-20", undefined, "2026-12-11")).toEqual({ from: "2026-11-20", to: "2026-12-11", isDefault: false });
  });

  it("compares this month with the same days of last month, capped at the month's end", () => {
    expect(previousPeriod({ from: "2026-12-01", to: "2026-12-11", isDefault: true })).toEqual({ from: "2026-11-01", to: "2026-11-11" });
    expect(previousPeriod({ from: "2026-03-01", to: "2026-03-31", isDefault: true })).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(previousPeriod({ from: "2026-01-01", to: "2026-01-15", isDefault: true })).toEqual({ from: "2025-12-01", to: "2025-12-15" });
  });

  it("compares a chosen range with the same number of days just before it", () => {
    const period = { from: "2026-11-01", to: "2026-11-30", isDefault: false };
    expect(periodDays(period)).toBe(30);
    expect(previousPeriod(period)).toEqual({ from: "2026-10-02", to: "2026-10-31" });
  });

  it("labels the period", () => {
    expect(periodLabel({ from: "2026-12-01", to: "2026-12-11", isDefault: true })).toBe("This month");
    expect(periodLabel({ from: "2026-12-05", to: "2026-12-05", isDefault: false })).toBe("5 Dec 2026");
    expect(periodLabel({ from: "2026-11-01", to: "2026-12-11", isDefault: false })).toBe("1 Nov – 11 Dec 2026");
    expect(periodLabel({ from: "2025-12-20", to: "2026-01-05", isDefault: false })).toBe("20 Dec 2025 – 5 Jan 2026");
  });
});

describe("sales dashboard totals", () => {
  it("leaves cancelled sales out of the money and counts them apart", () => {
    const totals = sumSales([
      sale({ id: 1, total_amount: "1000.00", paid_amount: "1000.00", balance_due: "0.00", payment_status: "paid", order_status: "delivered" }),
      sale({ id: 2, total_amount: "500.50", paid_amount: "200.00", balance_due: "300.50", payment_status: "partial", order_status: "confirmed" }),
      sale({ id: 3, total_amount: "300.00" }),
      sale({ id: 4, total_amount: "9999.00", order_status: "cancelled" }),
    ]);
    expect(totals.revenue).toBeCloseTo(1800.5);
    expect(totals.collected).toBeCloseTo(1200);
    expect(totals.outstanding).toBeCloseTo(1300.5);
    expect(totals).toMatchObject({ count: 3, cancelled: 1, paid: 1, partial: 1, unpaid: 1 });
    expect(totals.byOrderStatus).toEqual({ placed: 1, confirmed: 1, delivered: 1, cancelled: 1 });
  });

  it("gives no change when there is nothing to compare with", () => {
    expect(percentChange(100, 0)).toBeNull();
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
  });
});

describe("sales dashboard trend", () => {
  it("puts a sale on its India-time day", () => {
    // 20:00 UTC on the 4th is 01:30 IST on the 5th.
    expect(istDay("2026-12-04T20:00:00Z")).toBe("2026-12-05");
    expect(istDay("2026-12-04T20:00:00+05:30")).toBe("2026-12-04");
    expect(istDay("2026-12-04T10:00:00")).toBe("2026-12-04");
  });

  it("has one point per day with empty days filled in", () => {
    const trend = buildTrend(
      [sale({ sold_at: "2026-12-02T05:00:00Z", total_amount: "100.00", paid_amount: "40.00" }), sale({ sold_at: "2026-12-02T08:00:00Z", total_amount: "50.00" }), sale({ sold_at: "2026-12-03T05:00:00Z", order_status: "cancelled" })],
      { from: "2026-12-01", to: "2026-12-03" },
    );
    expect(trend.map((p) => [p.label, p.revenue, p.collected])).toEqual([["1 Dec", 0, 0], ["2 Dec", 150, 40], ["3 Dec", 0, 0]]);
  });

  it("switches to one point per month for long periods", () => {
    const trend = buildTrend([sale({ sold_at: "2026-03-10T05:00:00Z", total_amount: "70.00" })], { from: "2026-01-15", to: "2026-04-02" });
    expect(trend.map((p) => [p.key, p.label, p.revenue])).toEqual([["2026-01", "Jan 26", 0], ["2026-02", "Feb 26", 0], ["2026-03", "Mar 26", 70], ["2026-04", "Apr 26", 0]]);
  });
});
