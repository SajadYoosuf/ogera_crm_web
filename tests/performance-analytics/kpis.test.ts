import { describe, expect, it } from "vitest";
import { describeDelta, formatValue } from "@/features/performance-analytics/kpis";

const m = (delta: number | string | null, delta_pct: number | null) => ({ delta, delta_pct, previous: 1 });

describe("describeDelta", () => {
  it("shows a percent for counts", () => expect(describeDelta(m(5, 12.5), "count")).toEqual({ text: "▲ 12.5%", tone: "up" }));
  it("shows a red drop", () => expect(describeDelta(m(-3, -30), "count")).toEqual({ text: "▼ 30.0%", tone: "down" }));
  it("shows points for rates", () => expect(describeDelta(m(-2.5, -10), "rate")).toEqual({ text: "▼ 2.5 pts", tone: "down" }));
  it("says New when there was nothing before", () => expect(describeDelta(m(4, null), "count")).toEqual({ text: "New", tone: "new" }));
  it("says no change on zero", () => expect(describeDelta(m(0, 0), "count")).toEqual({ text: "No change", tone: "flat" }));
  it("is empty without a comparison", () => expect(describeDelta(m(null, null), "count")).toBeNull());
});

describe("formatValue", () => {
  it("handles empty, money, rate and count", () => {
    expect(formatValue(null, "count")).toBe("—");
    expect(formatValue("40000.00", "money")).toBe("₹40,000");
    expect(formatValue(33.333, "rate")).toBe("33.3%");
    expect(formatValue(1500, "count")).toBe("1,500");
  });
});
