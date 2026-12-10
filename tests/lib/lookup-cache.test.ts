import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearLookupCache, request } from "@/lib/api/auth";

const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
const auth = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

describe("lookup cache in request()", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    clearLookupCache();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reuses a lookup list and gives each caller its own copy", async () => {
    fetchMock.mockImplementation(() => ok([{ id: 1, name: "Walk-in" }]));
    const first = await request<{ id: number; name: string }[]>("/lead-sources", auth("a"));
    first[0].name = "changed by one screen";
    const second = await request<{ id: number; name: string }[]>("/lead-sources", auth("a"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second[0].name).toBe("Walk-in");
  });

  it("asks again after any change, for another user, and for non-lookup paths", async () => {
    fetchMock.mockImplementation(() => ok([]));
    await request("/branches", auth("a"));
    await request("/branches", auth("b"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await request("/branches", { ...auth("a"), method: "POST", body: "{}" });
    await request("/branches", auth("a"));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await request("/contacts?skip=0", auth("a"));
    await request("/contacts?skip=0", auth("a"));
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it("does not keep a failed request", async () => {
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response("{}", { status: 500 }))).mockImplementation(() => ok(["ok"]));
    await expect(request("/leads/statuses", auth("a"))).rejects.toBeTruthy();
    await expect(request("/leads/statuses", auth("a"))).resolves.toEqual(["ok"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
