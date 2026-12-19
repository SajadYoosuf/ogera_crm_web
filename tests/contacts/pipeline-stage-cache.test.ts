import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPipelineStageCache, listPipelineStages } from "@/features/contacts/api/contacts";

const STAGES = [{ id: 1, slug: "new_lead", label: "New Lead", order_index: 1, contact_type: "consumer" }];

describe("listPipelineStages cache", () => {
  beforeEach(() => {
    clearPipelineStageCache();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(STAGES), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches once per token and contact type", async () => {
    await listPipelineStages("token-a", "consumer");
    await listPipelineStages("token-a", "consumer");
    expect(fetch).toHaveBeenCalledTimes(1);

    await listPipelineStages("token-a", "partner");
    expect(fetch).toHaveBeenCalledTimes(2);

    await listPipelineStages("token-b", "consumer");
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("refetches after clearPipelineStageCache", async () => {
    await listPipelineStages("token-a", "consumer");
    clearPipelineStageCache();
    await listPipelineStages("token-a", "consumer");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not cache a failed request", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockRejectedValueOnce(new TypeError("network down"))
      .mockResolvedValueOnce(new Response(JSON.stringify(STAGES), { status: 200, headers: { "Content-Type": "application/json" } })));

    await expect(listPipelineStages("token-a", "consumer")).rejects.toBeDefined();
    await expect(listPipelineStages("token-a", "consumer")).resolves.toEqual(STAGES);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
