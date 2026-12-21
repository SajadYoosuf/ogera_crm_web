import { afterEach, describe, expect, it, vi } from "vitest";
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
