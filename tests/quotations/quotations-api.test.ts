import { beforeEach, describe, expect, it, vi } from "vitest";

const apiCall = vi.fn();
vi.mock("@/lib/api/auth", () => ({ apiCall: (...args: unknown[]) => apiCall(...args), API_BASE_URL: "http://api.test/api/v1" }));

import { convertQuotationsBulk, listQuotations } from "@/features/quotations/api/quotations";

beforeEach(() => apiCall.mockReset().mockResolvedValue({}));

describe("listQuotations", () => {
  it("asks only for accepted quotes with no sale when ready_to_convert is set", async () => {
    await listQuotations("tok", { ready_to_convert: true, page: 1, limit: 10 });
    expect(apiCall).toHaveBeenCalledWith("tok", "GET", "/quotations?ready_to_convert=true&page=1&limit=10");
  });

  it("leaves the filter out when it is not set", async () => {
    await listQuotations("tok", { status: "sent" });
    expect(apiCall).toHaveBeenCalledWith("tok", "GET", "/quotations?status=sent");
  });
});

describe("convertQuotationsBulk", () => {
  it("posts the quote ids and returns the per-quote outcomes", async () => {
    const reply = { converted: 1, failed: 1, results: [{ id: 1, quote_no: "QT-1", ok: true, sale_id: 9, error: null }, { id: 2, quote_no: null, ok: false, sale_id: null, error: "Quotation not found" }] };
    apiCall.mockResolvedValue(reply);
    await expect(convertQuotationsBulk("tok", [1, 2])).resolves.toEqual(reply);
    expect(apiCall).toHaveBeenCalledWith("tok", "POST", "/quotations/convert-bulk", { quote_ids: [1, 2] });
  });
});
