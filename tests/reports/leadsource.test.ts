import { describe, expect, it } from "vitest";
import { parseSourceState, serializeSourceState } from "@/features/reports/leadsource/query";
import { rate, waitLabel } from "@/features/reports/leadsource/format";

describe("lead source report", () => {
  it("orders a reversed range, drops a bad employee and round-trips", () => {
    const state = parseSourceState(new URLSearchParams("from=2026-12-09&to=2026-12-01&employee=7"));
    expect(state).toEqual({ from: "2026-12-01", to: "2026-12-09", employee: 7 });
    expect(parseSourceState(serializeSourceState(state))).toEqual(state);
    expect(parseSourceState(new URLSearchParams("employee=abc"), "2026-12-09").employee).toBeUndefined();
  });

  it("formats rates and waits", () => {
    expect(rate(33.3)).toBe("33.3%");
    expect(rate(null)).toBe("—");
    expect(waitLabel(null)).toBe("—");
    expect(waitLabel(0)).toBe("< 1 min");
    expect(waitLabel(12)).toBe("12 min");
    expect(waitLabel(125)).toBe("2 h 5 min");
    expect(waitLabel(120)).toBe("2 h");
    expect(waitLabel(4320)).toBe("3 d");
  });
});
