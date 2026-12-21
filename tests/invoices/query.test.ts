import { describe, expect, it } from "vitest";
import { DEFAULT_INVOICES_STATE, hasInvoiceFilters, parseInvoicesQuery, serializeInvoicesQuery, toApiQuery } from "@/features/invoices/query";

const parse = (qs: string) => parseInvoicesQuery(new URLSearchParams(qs));

describe("invoice register URL state", () => {
  it("falls back to defaults for an empty or junk address", () => {
    expect(parse("")).toEqual({ ...DEFAULT_INVOICES_STATE, status: undefined, payment_status: undefined, branch_id: undefined, from: undefined, to: undefined });
    const junk = parse("status=nope&payment=maybe&page=0&limit=7&branch=abc&from=2026-02-31");
    expect(junk.status).toBeUndefined();
    expect(junk.payment_status).toBeUndefined();
    expect(junk.page).toBe(1);
    expect(junk.limit).toBe(20);
    expect(junk.branch_id).toBeUndefined();
    expect(junk.from).toBeUndefined();
  });

  it("reads every filter and round-trips through the URL", () => {
    const state = parse("q=asha&status=overdue&payment=partial&branch=3&from=2026-12-01&to=2026-12-15&page=2&limit=50");
    expect(state).toMatchObject({ q: "asha", status: "overdue", payment_status: "partial", branch_id: 3, from: "2026-12-01", to: "2026-12-15", page: 2, limit: 50 });
    expect(parse(serializeInvoicesQuery(state))).toEqual(state);
  });

  it("leaves defaults out of the URL", () => {
    expect(serializeInvoicesQuery({ ...DEFAULT_INVOICES_STATE })).toBe("");
  });

  it("knows when a filter is on", () => {
    expect(hasInvoiceFilters(parse(""))).toBe(false);
    expect(hasInvoiceFilters(parse("status=draft"))).toBe(true);
    expect(hasInvoiceFilters(parse("page=3"))).toBe(false);
  });

  it("sends the branch only for admin and manager", () => {
    const state = parse("branch=4");
    expect(toApiQuery(state, true).branch_id).toBe(4);
    expect(toApiQuery(state, false).branch_id).toBeUndefined();
  });
});
