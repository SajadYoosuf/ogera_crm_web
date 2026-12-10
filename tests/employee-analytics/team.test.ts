import { describe, expect, it } from "vitest";
import { focusGroups, sellers } from "@/features/employee-analytics/team";
import type { DirectoryRow, FlagTone } from "@/features/employee-analytics/types";

const person = (name: string, sales: string, flags: [string, FlagTone][] = []) => ({
  name, metrics: { sales_value: { value: sales } },
  flags: flags.map(([code, tone]) => ({ code, tone, title: code, detail: "" })),
}) as unknown as DirectoryRow;

describe("focusGroups", () => {
  it("counts shared problems, urgent first, and ignores good news", () => {
    const rows = [
      person("a", "0", [["cold_leads", "warn"], ["no_activity", "bad"]]),
      person("b", "0", [["cold_leads", "warn"]]),
      person("c", "0", [["top_seller", "good"]]),
    ];
    expect(focusGroups(rows).map((g) => [g.code, g.count, g.urgent])).toEqual([["no_activity", 1, true], ["cold_leads", 2, false]]);
  });
});

describe("sellers", () => {
  it("ranks by value, not by text, and counts who sold nothing", () => {
    const out = sellers([person("a", "900.00"), person("b", "10000.00"), person("c", "0.00")], 1);
    expect(out.top.map((r) => r.name)).toEqual(["b"]);
    expect([out.max, out.others, out.none]).toEqual([10000, 1, 1]);
  });
});
