import { afterEach, describe, expect, it, vi } from "vitest";
import { getLeadReport } from "@/features/reports/api/reports";

const calls: string[] = [];

vi.mock("@/lib/api/auth", () => ({
  apiCall: vi.fn(async (_token: string, _method: string, path: string) => {
    calls.push(path);
    const skip = Number(new URL(`http://x${path}`).searchParams.get("skip"));
    const limit = Number(new URL(`http://x${path}`).searchParams.get("limit"));
    const total = 1200;
    const items = Array.from({ length: Math.max(0, Math.min(limit, total - skip)) }, (_, i) => ({ id: skip + i + 1 }));
    return { summary: { total }, items, total, skip, limit, generated_at: "2026-12-09T00:00:00Z" };
  }),
}));

afterEach(() => { calls.length = 0; });

describe("lead report API client", () => {
  it("maps filters onto the query string and skips empty ones", async () => {
    await getLeadReport("t", { from: "2026-12-01", to: "2026-12-08", employee: 7, status: "" }, { skip: 25, limit: 25 });
    expect(calls[0]).toBe("/reports/leads?date_from=2026-12-01&date_to=2026-12-08&assigned_to=7&skip=25&limit=25");
  });
});
