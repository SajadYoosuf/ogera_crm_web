import { describe, expect, it } from "vitest";
import { defaultRange, parseReportState, serializeReportState, toFilters } from "@/features/reports/query";

const TODAY = "2026-12-09";

describe("lead report URL state", () => {
  it("defaults to the last 30 days when the URL has no dates", () => {
    expect(defaultRange(TODAY)).toEqual({ from: "2026-11-10", to: "2026-12-09" });
    const state = parseReportState(new URLSearchParams(), TODAY);
    expect(state).toMatchObject({ from: "2026-11-10", to: "2026-12-09", employee: undefined, status: undefined, page: 1 });
  });

  it("reads filters and page", () => {
    const state = parseReportState(new URLSearchParams("from=2026-12-01&to=2026-12-08&employee=4&status=converted&page=3"), TODAY);
    expect(state).toEqual({ from: "2026-12-01", to: "2026-12-08", employee: 4, status: "converted", page: 3 });
  });

  it("ignores junk values", () => {
    const state = parseReportState(new URLSearchParams("from=yesterday&employee=abc&page=-2"), TODAY);
    expect(state.from).toBe("2026-11-10");
    expect(state.employee).toBeUndefined();
    expect(state.page).toBe(1);
  });

  it("swaps a reversed range instead of sending one the server rejects", () => {
    const state = parseReportState(new URLSearchParams("from=2026-12-08&to=2026-12-01"), TODAY);
    expect([state.from, state.to]).toEqual(["2026-12-01", "2026-12-08"]);
  });

  it("round-trips and omits page 1", () => {
    const state = { from: "2026-12-01", to: "2026-12-08", employee: 4, status: "new", page: 1 };
    const qs = serializeReportState(state).toString();
    expect(qs).toBe("from=2026-12-01&to=2026-12-08&employee=4&status=new");
    expect(parseReportState(new URLSearchParams(qs), TODAY)).toEqual(state);
    expect(toFilters({ ...state, page: 5 })).toEqual({ from: "2026-12-01", to: "2026-12-08", employee: 4, status: "new" });
  });
});
