import { describe, expect, it } from "vitest";
import { parsePerformanceState, serializePerformanceState } from "@/features/reports/performance/query";
import { rate } from "@/features/reports/performance/format";

describe("employee performance url state", () => {
  it("falls back to the default range and drops a bad employee", () => {
    const state = parsePerformanceState(new URLSearchParams("employee=abc&from=nope"), "2026-12-09");
    expect(state.employee).toBeUndefined();
    expect(state.from! <= state.to!).toBe(true);
  });

  it("orders a reversed range and round-trips", () => {
    const state = parsePerformanceState(new URLSearchParams("from=2026-12-09&to=2026-12-01&employee=7"));
    expect(state).toEqual({ from: "2026-12-01", to: "2026-12-09", employee: 7 });
    expect(parsePerformanceState(serializePerformanceState(state))).toEqual(state);
  });

  it("formats a rate and shows a dash when there is nothing to divide", () => {
    expect(rate(33.3)).toBe("33.3%");
    expect(rate(0)).toBe("0%");
    expect(rate(null)).toBe("—");
  });
});
