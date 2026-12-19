import { describe, expect, it, vi, beforeEach } from "vitest";
import { getContactSales, type ContactSalesResponse } from "@/features/contacts/api/contacts";

// Intercept the shared `request` helper so no real network calls are made.
vi.mock("@/lib/api/auth", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/auth")>()),
  request: vi.fn(),
}));

import { request, ApiError } from "@/lib/api/auth";

const mockRequest = vi.mocked(request);

function makeResponse(overrides: Partial<ContactSalesResponse> = {}): ContactSalesResponse {
  return {
    summary: { total_count: 2, lifetime_value: "3500.00", outstanding_balance: "0.00" },
    items: [
      {
        id: 101, sale_no: "S-001", sold_at: "2026-11-01T10:00:00",
        source: "pipeline", order_status: "delivered", payment_status: "paid",
        customer: { id: 7, name: "Asha", phone: "+919000000007" },
        branch: { id: 1, name: "Malappuram" },
        created_by: { id: 3, name: "Anu Sales" },
        items_summary: "Steel Tank ×1", item_count: 1,
        total_amount: "2000.00", paid_amount: "2000.00", balance_due: "0.00",
        cancel_reason: null,
      },
      {
        id: 102, sale_no: "S-002", sold_at: "2026-10-15T09:00:00",
        source: "direct", order_status: "confirmed", payment_status: "partial",
        customer: { id: 7, name: "Asha", phone: "+919000000007" },
        branch: { id: 1, name: "Malappuram" },
        created_by: { id: 3, name: "Anu Sales" },
        items_summary: "Stand ×2", item_count: 1,
        total_amount: "1500.00", paid_amount: "500.00", balance_due: "1000.00",
        cancel_reason: null,
      },
    ],
    ...overrides,
  };
}

describe("getContactSales", () => {
  beforeEach(() => vi.clearAllMocks());

  it("calls GET /contacts/{id}/sales with the token", async () => {
    mockRequest.mockResolvedValueOnce(makeResponse());
    await getContactSales("test-token", 7);
    expect(mockRequest).toHaveBeenCalledOnce();
    const [path, options] = mockRequest.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(path).toBe("/contacts/7/sales");
    expect(options.headers?.Authorization).toBe("Bearer test-token");
  });

  it("returns the full ContactSalesResponse", async () => {
    const data = makeResponse();
    mockRequest.mockResolvedValueOnce(data);
    const result = await getContactSales("test-token", 7);
    expect(result.summary.total_count).toBe(2);
    expect(result.items).toHaveLength(2);
    expect(result.items[0].sale_no).toBe("S-001");
  });

  it("propagates a 404 as an ApiError", async () => {
    mockRequest.mockRejectedValueOnce(new ApiError("unknown", "That contact no longer exists.", 404));
    await expect(getContactSales("test-token", 999)).rejects.toThrow("That contact no longer exists.");
  });

  it("propagates a 401 as an ApiError", async () => {
    mockRequest.mockRejectedValueOnce(new ApiError("invalid_credentials", "Your session has expired. Please sign in again.", 401));
    await expect(getContactSales("test-token", 7)).rejects.toMatchObject({ status: 401 });
  });
});
