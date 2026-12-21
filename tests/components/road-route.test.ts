import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearRoadCache } from "@/features/field-map/roadCache";
import { matchToRoads, movePoints, thin, type LatLng } from "@/features/field-map/roadRoute";

const ping = (minute: number, latitude: number, longitude: number) => ({
  latitude, longitude, state: "moving", recordedAt: `2026-12-17T05:${String(minute).padStart(2, "0")}:00Z`,
});

describe("thin", () => {
  it("drops pings that barely moved, keeps the last one", () => {
    const points: LatLng[] = [[11.2588, 75.7804], [11.25881, 75.78041], [11.2600, 75.7804], [11.26001, 75.78041]];
    expect(thin(points)).toEqual([points[0], points[2], points[3]]);
  });
});

describe("movePoints", () => {
  const route = [ping(0, 11.0, 75.0), ping(2, 11.1, 75.1), ping(4, 11.2, 75.2), ping(6, 11.3, 75.3), ping(8, 11.4, 75.4)];
  it("adds the ping before and after, so the path joins the stops", () => {
    const got = movePoints(route, route[2], route[2]);
    expect(got.map((p) => p.latitude)).toEqual([11.1, 11.2, 11.3]);
  });
  it("does not run past either end of the day", () => {
    expect(movePoints(route, route[0], route[4])).toHaveLength(5);
  });
});

describe("matchToRoads", () => {
  afterEach(() => vi.unstubAllGlobals());
  const points: LatLng[] = [[11.2588, 75.7804], [11.262, 75.785], [11.265, 75.791]];

  it("returns the road line and the road length from the router", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true,
      json: async () => ({ code: "Ok", matchings: [{ distance: 1794, geometry: { coordinates: [[75.7811, 11.2588], [75.7855, 11.2600], [75.791, 11.265]] } }] }),
    })));
    const road = await matchToRoads(points, new AbortController().signal);
    expect(road?.distance).toBe(1794);
    expect(road?.line[0]).toEqual([11.2588, 75.7811]); // router gives lng,lat; the map wants lat,lng
    expect(road?.approximate).toBe(false);
  });

  it("asks the router once for the same journey, then answers from memory until logout clears it", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ code: "Ok", matchings: [{ distance: 1794, geometry: { coordinates: [[75.7811, 11.2588], [75.791, 11.265]] } }] }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    clearRoadCache();
    const signal = new AbortController().signal;
    await matchToRoads(points, signal);
    await matchToRoads(points, signal);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    clearRoadCache();
    await matchToRoads(points, signal);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns null when the router cannot be reached, so the caller keeps the straight line", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await matchToRoads([[11.3, 75.8], [11.31, 75.81]], new AbortController().signal)).toBeNull();
  });
});

describe("matchToRoads: stretches the router cannot match", () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => clearRoadCache());

  // Points 110 m apart in a line, so none is dropped as jitter.
  const line = (n: number): LatLng[] => Array.from({ length: n }, (_, i) => [11.2 + i * 0.001, 75.78] as LatLng);
  const ok = (coords: [number, number][], distance: number) => ({ ok: true, status: 200, json: async () => ({ code: "Ok", matchings: [{ distance, geometry: { coordinates: coords } }] }) });
  const noMatch = { ok: false, status: 400, json: async () => ({ code: "NoMatch" }) };
  const signal = () => new AbortController().signal;
  const coordCount = (url: string) => url.split("/driving/")[1].split("?")[0].split(";").length;

  it("joins two road pieces along the road between them, not a straight line", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/route/v1/")) return { ok: true, status: 200, json: async () => ({ code: "Ok", routes: [{ distance: 600, geometry: { coordinates: [[75.78, 11.2031], [75.7815, 11.2045], [75.78, 11.206]] } }] }) };
      return { ok: true, status: 200, json: async () => ({ code: "Ok", matchings: [
        { distance: 400, geometry: { coordinates: [[75.78, 11.2], [75.78, 11.203]] } },
        { distance: 400, geometry: { coordinates: [[75.78, 11.206], [75.78, 11.209]] } },
      ] }) };
    }));
    const road = await matchToRoads(line(10), signal());
    expect(calls.some((url) => url.includes("/route/v1/"))).toBe(true);
    expect(road?.approximate).toBe(false);
    expect(road?.line).toContainEqual([11.2045, 75.7815]); // the bend of the connecting road
    expect(road?.distance).toBe(400 + 600 + 400);
  });

  it("falls back to a straight bridge, and says so, when even the road between the pieces cannot be found", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/route/v1/")) return noMatch;
      return { ok: true, status: 200, json: async () => ({ code: "Ok", matchings: [
        { distance: 400, geometry: { coordinates: [[75.78, 11.2], [75.78, 11.203]] } },
        { distance: 400, geometry: { coordinates: [[75.78, 11.206], [75.78, 11.209]] } },
      ] }) };
    }));
    const road = await matchToRoads(line(10), signal());
    expect(road?.approximate).toBe(true);
    expect(road?.line).toHaveLength(4);
  });

  it("tries again with a wider reach when a stretch does not match at first", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(url);
      return url.includes("radiuses=30;") ? noMatch : ok([[75.78, 11.2], [75.78, 11.209]], 5000);
    }));
    const road = await matchToRoads(line(10), signal());
    expect(urls).toHaveLength(2);
    expect(urls[1]).toContain("radiuses=80;");
    expect(road?.approximate).toBe(false);
  });

  it("cuts a stretch in half when it never matches, so only the bad part stays straight", async () => {
    const sizes: number[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const n = coordCount(url);
      sizes.push(n);
      // The whole stretch fails, a half of five points matches, the other half fails.
      if (n === 10) return noMatch;
      return url.includes("/driving/75.780000,11.200000;") ? ok([[75.78, 11.2], [75.78, 11.204]], 5000) : noMatch; // only the first half starts at the first point
    }));
    const road = await matchToRoads(line(10), signal());
    expect(sizes.slice(0, 2)).toEqual([10, 10]); // both reaches on the whole stretch
    expect(sizes).toContain(5);                 // then the halves
    expect(road).not.toBeNull();                 // the matched half is kept
    expect(road?.approximate).toBe(true);        // the other half is drawn straight
  });

  it("does not keep asking when the server is refusing requests", async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await matchToRoads(line(10), signal())).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2); // the first try and one retry, no splitting
  }, 10_000);
});
