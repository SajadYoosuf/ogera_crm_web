/*
 * Remembered road routes. The public routing server is shared and rate limited, so every answer is kept: in memory,
 * and in localStorage so another tab, a reload, or a visit days later shows a finished day at once. A day that is over
 * never changes, so its routes are safe to keep; they expire after a month and the oldest go first when the store is
 * full. A journey that failed is not asked again for a minute and a half. No imports on purpose: logout clears this,
 * and must not load the map code to do it.
 */

export type StoredPath = { line: [number, number][]; distance: number; /** Some stretch could not be put on a road and is drawn straight. */ approximate: boolean };

export const cache = new Map<string, StoredPath>();
export const failedAt = new Map<string, number>();
export const RETRY_AFTER_MS = 90_000;

const STORE_PREFIX = "ogera.road.v2:";
const OLD_PREFIXES = ["ogera.road.v1:"]; // the earlier tab-only copy, removed so it does not sit there unused
export const STORE_MAX = 150;
export const STORE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

type Stored = { at: number; path: StoredPath };

const hashOf = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + text.length.toString(36);
};

const storedNames = () => Object.keys(localStorage).filter((name) => name.startsWith(STORE_PREFIX));

export function readStored(key: string): StoredPath | null {
  try {
    const name = STORE_PREFIX + hashOf(key);
    const raw = localStorage.getItem(name);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Stored;
    if (!entry?.path || Date.now() - entry.at > STORE_TTL_MS) { localStorage.removeItem(name); return null; }
    return entry.path;
  } catch {
    return null;
  }
}

/** Removes the oldest answers until at most `keep` remain. */
function trim(keep: number) {
  const dated = storedNames().map((name) => {
    let at = 0;
    try { at = (JSON.parse(localStorage.getItem(name) ?? "{}") as Partial<Stored>).at ?? 0; } catch { /* unreadable: counts as oldest */ }
    return { name, at };
  }).sort((a, b) => a.at - b.at);
  dated.slice(0, Math.max(0, dated.length - keep)).forEach((item) => localStorage.removeItem(item.name));
}

export function writeStored(key: string, path: StoredPath) {
  const value = JSON.stringify({ at: Date.now(), path } satisfies Stored);
  const name = STORE_PREFIX + hashOf(key);
  try {
    trim(STORE_MAX - 1);
    localStorage.setItem(name, value);
  } catch {
    try {
      // Storage is full: make room by dropping the older half, then try once more.
      trim(Math.floor(STORE_MAX / 2));
      localStorage.setItem(name, value);
    } catch {
      // Still no room or storage is blocked: the in-memory copy serves this visit.
    }
  }
}

/** Forgets every stored route. Called on logout: where a person went is not for the next user of this browser. */
export function clearRoadCache() {
  cache.clear();
  failedAt.clear();
  try {
    storedNames().forEach((name) => localStorage.removeItem(name));
    for (const old of OLD_PREFIXES) Object.keys(sessionStorage).filter((name) => name.startsWith(old)).forEach((name) => sessionStorage.removeItem(name));
  } catch {
    // Nothing stored that could be cleared.
  }
}
