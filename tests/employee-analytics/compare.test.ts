import { describe, expect, it } from "vitest";
import { assignSlots, type CompareMetric, groupMetrics } from "@/features/employee-analytics/compare";

const metric = (key: string, ...values: (number | null)[]): CompareMetric => ({
  key, label: key, kind: "count", better: "high", best: null,
  values: Object.fromEntries(values.map((value, i) => [String(i + 1), { value, previous: null, delta: null, delta_pct: null }])),
});

describe("assignSlots", () => {
  it("keeps a person's colour when someone before them is removed", () => {
    const first = assignSlots({}, [4, 5, 6]);
    expect(assignSlots(first, [5, 6])).toEqual({ 5: 1, 6: 2 });
  });
  it("gives a newcomer the lowest free colour", () => {
    expect(assignSlots({ 5: 1, 6: 2 }, [5, 6, 9])).toEqual({ 5: 1, 6: 2, 9: 0 });
  });
});

describe("groupMetrics", () => {
  it("draws only metrics with a figure and names the rest", () => {
    const { groups, empty } = groupMetrics([metric("sales_value", 0, 0), metric("leads_assigned", 101, 100), metric("avg_deal", null, null), metric("calls", 0, 3)]);
    expect(groups.map((g) => [g.title, g.metrics.map((m) => m.key)])).toEqual([["Leads", ["leads_assigned"]], ["Activity and follow-ups", ["calls"]]]);
    expect(empty.map((m) => m.key)).toEqual(["sales_value", "avg_deal"]);
  });
});
