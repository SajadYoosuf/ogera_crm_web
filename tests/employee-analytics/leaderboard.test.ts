import { describe, expect, it } from "vitest";
import { type Entry, standings } from "@/features/employee-analytics/leaderboard";

const entry = (name: string, value: number | string | null) => ({ name, value }) as unknown as Entry;
const places = (list: { name: string; place?: number }[]) => list.map((e) => [e.name, e.place]);

describe("standings", () => {
  it("gives no place to people with nothing, instead of ranking them by name", () => {
    const out = standings([entry("Nabeel", "5800.00"), entry("ajith", "0.00"), entry("Ajmal", "0.00")], "high");
    expect(places(out.podium)).toEqual([["Nabeel", 1]]);
    expect(out.rest).toEqual([]);
    expect(out.unplaced.map((e) => e.name)).toEqual(["ajith", "Ajmal"]);
  });

  it("shares a place between equal figures", () => {
    const out = standings([entry("b", 5), entry("a", 5), entry("c", 2), entry("d", 1)], "high");
    expect(places(out.podium)).toEqual([["a", 1], ["b", 1], ["c", 3]]);
    expect(places(out.rest)).toEqual([["d", 4]]);
  });

  it("treats zero as the best score where lower is better, and drops the podium on a wide tie", () => {
    const out = standings([entry("a", 0), entry("b", 0), entry("c", 0), entry("d", 0), entry("e", 3), entry("f", null)], "low");
    expect(out.podium).toEqual([]);
    expect(places(out.rest)).toEqual([["a", 1], ["b", 1], ["c", 1], ["d", 1], ["e", 5]]);
    expect(out.unplaced.map((e) => e.name)).toEqual(["f"]);
  });
});
