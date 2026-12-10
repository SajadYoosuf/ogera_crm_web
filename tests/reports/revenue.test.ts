import { describe, expect, it } from "vitest";
import { parseRevenueState, serializeRevenueState, toRevenueFilters } from "@/features/reports/revenue/query";

describe("revenue report url state", () => {
  it("falls back to the default range and ignores a bad status", () => {
    const state = parseRevenueState(new URLSearchParams("status=pending&employee=-2&page=0"), "2026-12-09");
    expect(state.status).toBeUndefined();
    expect(state.employee).toBeUndefined();
    expect(state.page).toBe(1);
    expect(state.from! <= state.to!).toBe(true);
  });

  it("keeps a valid payment status and orders a reversed range", () => {
    const state = parseRevenueState(new URLSearchParams("from=2026-12-09&to=2026-12-01&status=partial&employee=4&page=3"));
    expect(state).toMatchObject({ from: "2026-12-01", to: "2026-12-09", status: "partial", employee: 4, page: 3 });
  });

  it("round-trips through the URL and sends no page to the API", () => {
    const state = parseRevenueState(new URLSearchParams("from=2026-12-01&to=2026-12-09&status=refunded&page=2"));
    expect(parseRevenueState(serializeRevenueState(state))).toEqual(state);
    expect(toRevenueFilters(state)).toEqual({ from: "2026-12-01", to: "2026-12-09", employee: undefined, status: "refunded" });
  });
});
