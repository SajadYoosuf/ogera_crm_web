// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORE_MAX, STORE_TTL_MS, clearRoadCache, readStored, writeStored, type StoredPath } from "@/features/field-map/roadCache";

const path = (n = 0): StoredPath => ({ line: [[11 + n, 75], [11.1 + n, 75.1]], distance: 1000 + n, approximate: false });
const count = () => Object.keys(localStorage).filter((name) => name.startsWith("ogera.road.v2:")).length;

describe("road route store", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); clearRoadCache(); });
  afterEach(() => vi.useRealTimers());

  it("keeps a route in localStorage, so another tab or a later visit can read it", () => {
    writeStored("a", path(1));
    expect(readStored("a")).toEqual(path(1));
    expect(readStored("b")).toBeNull();
  });

  it("forgets a route after a month", () => {
    vi.useFakeTimers();
    writeStored("a", path());
    vi.advanceTimersByTime(STORE_TTL_MS + 1000);
    expect(readStored("a")).toBeNull();
    expect(count()).toBe(0);
  });

  it("drops the oldest routes first when it holds too many", () => {
    vi.useFakeTimers();
    for (let i = 0; i < STORE_MAX + 5; i++) { writeStored(`k${i}`, path(i)); vi.advanceTimersByTime(10); }
    expect(count()).toBe(STORE_MAX);
    expect(readStored("k0")).toBeNull();
    expect(readStored(`k${STORE_MAX + 4}`)).not.toBeNull();
  });

  it("clears everything on logout, including the old tab-only copy", () => {
    sessionStorage.setItem("ogera.road.v1:old", "{}");
    writeStored("a", path());
    clearRoadCache();
    expect(readStored("a")).toBeNull();
    expect(sessionStorage.getItem("ogera.road.v1:old")).toBeNull();
  });

  it("does not break when storage is full", () => {
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    expect(() => writeStored("a", path())).not.toThrow();
    set.mockRestore();
  });
});
