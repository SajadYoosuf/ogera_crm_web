import { describe, expect, it } from "vitest";
import {
  DEFAULT_SALES_STATE,
  hasSalesFilters,
  parseSalesState,
  serializeSalesState,
  toApiQuery,
} from "@/features/sales/query";

const parse = (qs: string) => parseSalesState(new URLSearchParams(qs));

describe("sales list URL state", () => {
  it("uses the defaults for an empty URL", () => {
    expect(parse("")).toEqual(DEFAULT_SALES_STATE);
    expect(serializeSalesState(DEFAULT_SALES_STATE).toString()).toBe("");
  });

  it("reads every filter and round-trips through the URL", () => {
    const state = parse(
      "q=Binu&order_status=placed&payment_status=partial&source=pipeline&branch_id=2&from=2026-11-01&to=2026-11-30&sort_by=total_amount&sort_dir=asc&page=3&limit=50",
    );
    expect(state).toMatchObject({
      q: "Binu",
      order_status: "placed",
      payment_status: "partial",
      source: "pipeline",
      branch_id: 2,
      from: "2026-11-01",
      to: "2026-11-30",
      sort_by: "total_amount",
      sort_dir: "asc",
      page: 3,
      limit: 50,
    });
    expect(parse(serializeSalesState(state).toString())).toEqual(state);
  });

  it("drops unknown or malformed values instead of sending them", () => {
    const state = parse("order_status=shipped&payment_status=free&source=web&branch_id=-4&from=05-11-2026&to=2026-02-31&page=0&limit=7&sort_by=name&sort_dir=sideways");
    expect(state.order_status).toBeUndefined();
    expect(state.payment_status).toBeUndefined();
    expect(state.source).toBeUndefined();
    expect(state.branch_id).toBeUndefined();
    expect(state.from).toBeUndefined();
    expect(state.to).toBeUndefined();
    expect(state.page).toBe(1);
    expect(state.limit).toBe(DEFAULT_SALES_STATE.limit);
    expect(state.sort_by).toBe("sold_at");
    expect(state.sort_dir).toBe("desc");
  });

  it("leaves default paging and sorting out of the URL", () => {
    const qs = serializeSalesState({ ...DEFAULT_SALES_STATE, source: "direct" }).toString();
    expect(qs).toBe("source=direct");
  });

  it("sends the branch filter only when the caller is admin or manager", () => {
    const state = { ...DEFAULT_SALES_STATE, branch_id: 5 };
    expect(toApiQuery(state, true).branch_id).toBe(5);
    expect(toApiQuery(state, false).branch_id).toBeUndefined();
  });

  it("trims the search text and omits it when blank", () => {
    expect(toApiQuery({ ...DEFAULT_SALES_STATE, q: "  Asha " }, false).q).toBe("Asha");
    expect(toApiQuery({ ...DEFAULT_SALES_STATE, q: "   " }, false).q).toBeUndefined();
  });

  it("reports whether a filter (not paging or sorting) is active", () => {
    expect(hasSalesFilters(DEFAULT_SALES_STATE)).toBe(false);
    expect(hasSalesFilters({ ...DEFAULT_SALES_STATE, page: 4, sort_dir: "asc" })).toBe(false);
    expect(hasSalesFilters({ ...DEFAULT_SALES_STATE, to: "2026-11-30" })).toBe(true);
  });
});
