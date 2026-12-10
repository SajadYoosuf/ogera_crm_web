import { describe, expect, it, vi } from "vitest";
import { getSalesReport } from "@/features/reports/sales/api";
import { formatDateOnly, isOverdue, rupees, rupeesPdf } from "@/features/reports/sales/format";
import { parseSalesState, serializeSalesState, toSalesFilters } from "@/features/reports/sales/query";

const calls: string[] = [];
vi.mock("@/lib/api/auth", () => ({
  apiCall: vi.fn(async (_t: string, _m: string, path: string) => { calls.push(path); return {}; }),
}));

const TODAY = "2026-12-09";

describe("sales report URL state", () => {
  it("defaults to the last 30 days", () => {
    expect(parseSalesState(new URLSearchParams(), TODAY)).toMatchObject({ from: "2026-11-10", to: "2026-12-09", status: undefined, employee: undefined, page: 1 });
  });

  it("reads filters, rejects an unknown status, and round-trips", () => {
    const state = parseSalesState(new URLSearchParams("from=2026-12-01&to=2026-12-08&employee=4&status=won&page=2"), TODAY);
    expect(state).toEqual({ from: "2026-12-01", to: "2026-12-08", employee: 4, status: "won", page: 2 });
    expect(parseSalesState(new URLSearchParams("status=pending"), TODAY).status).toBeUndefined();
    expect(serializeSalesState(state).toString()).toBe("from=2026-12-01&to=2026-12-08&employee=4&status=won&page=2");
    expect(toSalesFilters(state)).toEqual({ from: "2026-12-01", to: "2026-12-08", employee: 4, status: "won" });
  });

  it("swaps a reversed range", () => {
    const state = parseSalesState(new URLSearchParams("from=2026-12-08&to=2026-12-01"), TODAY);
    expect([state.from, state.to]).toEqual(["2026-12-01", "2026-12-08"]);
  });
});

describe("sales report formatting", () => {
  it("groups rupees the Indian way and keeps decimals only when present", () => {
    expect(rupees("50000.00")).toBe("₹50,000");
    expect(rupees("123456.50")).toBe("₹1,23,456.5");
    expect(rupees(null)).toBe("—");
    expect(rupeesPdf("45000.00")).toBe("Rs. 45,000");
    expect(rupeesPdf(undefined)).toBe("—");
  });

  it("formats date-only values and flags overdue open deals", () => {
    expect(formatDateOnly("2026-12-15", new Date("2026-12-09T00:00:00Z"))).toBe("15 Dec");
    expect(formatDateOnly(null)).toBe("—");
    expect(isOverdue("2026-12-01", "open", TODAY)).toBe(true);
    expect(isOverdue("2026-12-01", "won", TODAY)).toBe(false);
    expect(isOverdue("2026-12-20", "open", TODAY)).toBe(false);
    expect(isOverdue(null, "open", TODAY)).toBe(false);
  });
});

describe("sales report API client", () => {
  it("maps filters onto the query string", async () => {
    await getSalesReport("t", { from: "2026-12-01", to: "2026-12-08", employee: 7, status: "lost" }, { skip: 25, limit: 25 });
    expect(calls[0]).toBe("/reports/sales?date_from=2026-12-01&date_to=2026-12-08&assigned_to=7&status=lost&skip=25&limit=25");
  });
});
