import { describe, expect, it, vi } from "vitest";

const apiCall = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/auth", () => ({ apiCall, ApiError: class extends Error {} }));

import { listEmployees } from "@/lib/api/employees";

describe("employee active flag", () => {
  it("turns the server's 1 and 0 into true and false", async () => {
    apiCall.mockResolvedValue({ items: [{ id: 1, role: "support", is_active: 1 }, { id: 2, role: "support", is_active: 0 }], total: 2, skip: 0, limit: 100 });
    const { items } = await listEmployees("t");
    expect(items.map((e) => e.is_active)).toEqual([true, false]);
  });
});
