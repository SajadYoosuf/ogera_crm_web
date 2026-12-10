import { describe, expect, it } from "vitest";
import { rosterRows } from "@/features/employee-analytics/exportRoster";
import type { DirectoryRow } from "@/features/employee-analytics/types";

const row = (over: Partial<DirectoryRow> = {}): DirectoryRow => ({
  id: 1, name: "Priya Nair", role: "tele_caller", role_name: "Tele Caller", branch: null, manager: null,
  metrics: { sales_value: { label: "Sales value", kind: "money", better: "high", value: "40000.00", previous: null, delta: null, delta_pct: null } },
  spark: [], last_activity_at: null, attainment: null, flags: [], attention: 0, ...over,
});

describe("rosterRows", () => {
  it("has one cell per header and leaves missing figures empty", () => {
    const { header, body } = rosterRows([row()]);
    expect(body[0]).toHaveLength(header.length);
    expect(body[0].slice(0, 5)).toEqual(["Priya Nair", "Tele Caller", "", "40000.00", ""]);
  });
  it("stops a typed name being run as a spreadsheet formula", () => {
    expect(rosterRows([row({ name: "=HYPERLINK(1)" })]).body[0][0]).toBe("'=HYPERLINK(1)");
  });
});
