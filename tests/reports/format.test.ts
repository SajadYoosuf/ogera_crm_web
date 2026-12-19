import { describe, expect, it } from "vitest";
import { formatDateTime, formatDay, percent, rangeLabel, responseTime } from "@/features/reports/format";

const NOW = new Date("2026-12-09T08:00:00Z");

describe("lead report formatting", () => {
  it("shows API UTC timestamps on the IST clock", () => {
    // 05:00 UTC = 10:30 IST. No trailing Z: still read as UTC.
    expect(formatDateTime("2026-12-08T05:00:00", NOW)).toBe("08 Dec, 10:30 AM");
    expect(formatDateTime("2026-12-08T09:15:00+00:00", NOW)).toBe("08 Dec, 2:45 PM");
  });

  it("adds the year only when it is not the current one", () => {
    expect(formatDay("2025-12-10T05:00:00Z", NOW)).toBe("10 Dec 2025");
    expect(formatDay("2026-12-10T05:00:00Z", NOW)).toBe("10 Dec");
  });

  it("uses a dash for missing values", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDay(undefined)).toBe("—");
  });

  it("describes how long the first contact took", () => {
    const created = "2026-12-08T05:00:00Z";
    expect(responseTime(created, null)).toBeNull();
    expect(responseTime(created, "2026-12-08T05:00:20Z")).toBe("< 1 min");
    expect(responseTime(created, "2026-12-08T05:15:00Z")).toBe("15 min");
    expect(responseTime(created, "2026-12-08T07:05:00Z")).toBe("2 h 5 min");
    expect(responseTime(created, "2026-12-08T07:00:00Z")).toBe("2 h");
    expect(responseTime(created, "2026-12-11T05:00:00Z")).toBe("3 d");
  });

  it("computes shares and range labels", () => {
    expect(percent(1, 3)).toBe("33%");
    expect(percent(0, 0)).toBe("0%");
    expect(rangeLabel("2026-12-01", "2026-12-08")).toContain("–");
    expect(rangeLabel("2026-12-01", "2026-12-01")).not.toContain("–");
    expect(rangeLabel()).toBe("All time");
  });
});
