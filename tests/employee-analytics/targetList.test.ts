import { describe, expect, it } from "vitest";
import { cleanAmount, filterPeople, metricTotals, pageOf, type Person } from "@/features/employee-analytics/targetList";

const person = (id: number, name: string, target?: string, achieved = "0", pace = "behind") => ({
  id, name, role_name: "Sales Executive", targets: target ? { calls: target } : {}, attainment: null,
  progress: target ? [{ metric: "calls", target, achieved, pace }] : [],
}) as unknown as Person;

const people = [person(1, "Asha", "0.10", "0.20", "done"), person(2, "Binu", "0.20", "0.10"), person(3, "Cyril")];

describe("targets list", () => {
  it("filters by name and by saved state", () => {
    expect(filterPeople(people, "calls", "bin", "all").map((p) => p.id)).toEqual([2]);
    expect(filterPeople(people, "calls", "", "unset").map((p) => p.id)).toEqual([3]);
    expect(filterPeople(people, "calls", "", "behind").map((p) => p.id)).toEqual([2]);
  });

  it("keeps the page inside range after the list shrinks", () => {
    const out = pageOf([1, 2, 3], 9, 2);
    expect([out.page, out.pages, out.from, out.to, out.items]).toEqual([2, 2, 3, 3, [3]]);
  });

  it("adds totals without float noise", () => {
    expect(metricTotals(people, "calls")).toEqual({ count: 2, target: 0.3, achieved: 0.3, percent: 100 });
  });

  it("allows one decimal point only", () => {
    expect(cleanAmount("₹1,2a.5.0")).toBe("12.50");
  });
});
