import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listPipelineContacts } from "@/features/contacts/api/contacts";

const TOTAL = 350;
const row = (id: number) => ({ id, name: `C${id}`, phone: "", district: "", assigned_to: null, lead_stage: null, products_count: 0, products_total: "0", sale_pending: false, created_at: "2026-12-01T00:00:00Z" });

describe("listPipelineContacts", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    // Later pages answer sooner, so they arrive out of order.
    fetchMock.mockImplementation(async (url: string) => {
      const skip = Number(new URL(url).searchParams.get("skip"));
      await new Promise((r) => setTimeout(r, 40 - skip / 10));
      const items = Array.from({ length: Math.min(100, TOTAL - skip) }, (_, i) => row(skip + i + 1));
      return new Response(JSON.stringify({ items, total: TOTAL, skip, limit: 100 }), { status: 200, headers: { "content-type": "application/json" } });
    });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads every page in parallel, keeps the server's order and reports progress", async () => {
    const progress: number[] = [];
    const all = await listPipelineContacts("t", "consumer", {}, { onProgress: (loaded) => progress.push(loaded.length) });
    expect(all.map((c) => c.id)).toEqual(Array.from({ length: TOTAL }, (_, i) => i + 1));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(progress[0]).toBe(100);
    expect(progress.at(-1)).toBe(TOTAL);
  });

  it("stops asking for pages once cancelled", async () => {
    const controller = new AbortController();
    const run = listPipelineContacts("t", "consumer", {}, { signal: controller.signal, onProgress: () => controller.abort() });
    await expect(run).rejects.toThrow();
    // The first page, plus at most the pages already sent before the abort was seen.
    expect(fetchMock.mock.calls.length).toBeLessThan(4);
  });
});
