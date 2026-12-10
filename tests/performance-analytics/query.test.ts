import { describe, expect, it } from "vitest";
import { apiPeriodParams, parsePeriod, serializePeriod } from "@/features/performance-analytics/query";

const q = (s: string) => new URLSearchParams(s);

describe("parsePeriod", () => {
  it("defaults to 30 days", () => expect(parsePeriod(q(""))).toEqual({ period: "30d" }));
  it("reads a preset", () => expect(parsePeriod(q("period=7d"))).toEqual({ period: "7d" }));
  it("ignores an unknown key", () => expect(parsePeriod(q("period=bogus"))).toEqual({ period: "30d" }));
  it("reads a custom range", () => expect(parsePeriod(q("period=custom&from=2026-01-01&to=2026-01-31"))).toEqual({ period: "custom", from: "2026-01-01", to: "2026-01-31" }));
  it("falls back when custom is half filled, malformed or reversed", () => {
    expect(parsePeriod(q("period=custom&from=2026-01-01"))).toEqual({ period: "30d" });
    expect(parsePeriod(q("period=custom&from=x&to=y"))).toEqual({ period: "30d" });
    expect(parsePeriod(q("period=custom&from=2026-02-01&to=2026-01-01"))).toEqual({ period: "30d" });
  });
});

describe("serializePeriod / apiPeriodParams", () => {
  it("leaves the default out of the URL", () => expect(serializePeriod({ period: "30d" })).toBe(""));
  it("round-trips a custom range", () => {
    const p = { period: "custom" as const, from: "2026-01-01", to: "2026-01-31" };
    expect(parsePeriod(q(serializePeriod(p)))).toEqual(p);
  });
  it("sends date_from and date_to to the API only for custom", () => {
    expect(apiPeriodParams({ period: "7d" }).toString()).toBe("period=7d");
    expect(apiPeriodParams({ period: "custom", from: "2026-01-01", to: "2026-01-31" }).toString()).toBe("period=custom&date_from=2026-01-01&date_to=2026-01-31");
  });
});
