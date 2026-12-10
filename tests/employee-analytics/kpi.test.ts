import { describe, expect, it } from "vitest";
import { describeDelta, formatMinutes, formatValue, recordHref, timeAgo } from "@/features/employee-analytics/kpi";

describe("formatMinutes", () => {
  it("reads naturally at every size", () => {
    expect(formatMinutes(0.4)).toBe("under 1 min");
    expect(formatMinutes(12)).toBe("12 min");
    expect(formatMinutes(75)).toBe("1 h 15 min");
    expect(formatMinutes(120)).toBe("2 h");
    expect(formatMinutes(2160)).toBe("1.5 days");
  });
});

describe("describeDelta", () => {
  const cell = (delta: number | null, delta_pct: number | null = null) => ({ delta, delta_pct });
  it("is green when a higher-is-better metric rises", () => expect(describeDelta(cell(5, 12.5), "count", "high")).toEqual({ text: "▲ 12.5%", tone: "good" }));
  it("is red when a lower-is-better metric rises", () => expect(describeDelta(cell(4, 50), "count", "low")).toEqual({ text: "▲ 50.0%", tone: "bad" }));
  it("is green when a lower-is-better metric falls", () => expect(describeDelta(cell(-30, -40), "minutes", "low")).toEqual({ text: "▼ 30 min", tone: "good" }));
  it("shows points for rates", () => expect(describeDelta(cell(-2.5, -10), "rate", "high")).toEqual({ text: "▼ 2.5 pts", tone: "bad" }));
  it("says New when there was nothing before", () => expect(describeDelta(cell(6, null), "count", "high")).toEqual({ text: "New", tone: "new" }));
  it("handles no change and no comparison", () => {
    expect(describeDelta(cell(0, 0), "count", "high")).toEqual({ text: "No change", tone: "flat" });
    expect(describeDelta(cell(null), "count", "high")).toBeNull();
  });
});

describe("formatValue", () => {
  it("formats each kind and empty", () => {
    expect(formatValue(null, "money")).toBe("—");
    expect(formatValue("40000.00", "money")).toBe("₹40,000");
    expect(formatValue(33.33, "rate")).toBe("33.3%");
    expect(formatValue(90, "minutes")).toBe("1 h 30 min");
    expect(formatValue(1500, "count")).toBe("1,500");
  });
});

describe("recordHref", () => {
  it("links the records that have a page", () => {
    expect(recordHref({ entity_type: "lead", entity_id: 7 })).toBe("/dashboard/leads?lead=7");
    expect(recordHref({ entity_type: "sale", entity_id: 3 })).toBe("/dashboard/sales/3");
    expect(recordHref({ entity_type: "quote", entity_id: 9, parent_id: 4 })).toBe("/dashboard/contacts/4/quotations/9");
  });
  it("leaves the rest unlinked", () => {
    expect(recordHref({ entity_type: "contact", entity_id: 1 })).toBeNull();
    expect(recordHref({ entity_type: "quote", entity_id: 9 })).toBeNull();
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-09T12:00:00Z");
  it("reads relative time", () => {
    expect(timeAgo(null, now)).toBe("never");
    expect(timeAgo("2026-12-09T11:59:00Z", now)).toBe("just now");
    expect(timeAgo("2026-12-09T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-08T10:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-12-04T12:00:00Z", now)).toBe("5 days ago");
  });
});
