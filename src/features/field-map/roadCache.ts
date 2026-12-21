/*
 * Remembered road routes. The public routing server is shared and rate limited, so every answer is kept: in memory, and
 * in sessionStorage so a reload or a revisit of a finished day is instant. A journey that failed is not asked again for
 * a minute and a half. No imports on purpose: logout clears this, and must not load the map code to do it.
 */

export type StoredPath = { line: [number, number][]; distance: number; /** Some stretch could not be put on a road and is drawn straight. */ approximate: boolean };

export const cache = new Map<string, StoredPath>();
export const failedAt = new Map<string, number>();
export const RETRY_AFTER_MS = 90_000;

const STORE_PREFIX = "ogera.road.v1:";
const STORE_MAX = 60;

const hashOf = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + text.length.toString(36);
};

export function readStored(key: string): StoredPath | null {
  try {
    const raw = sessionStorage.getItem(STORE_PREFIX + hashOf(key));
    return raw ? (JSON.parse(raw) as StoredPath) : null;
  } catch {
    return null;
  }
}

export function writeStored(key: string, path: StoredPath) {
  try {
    const names = Object.keys(sessionStorage).filter((name) => name.startsWith(STORE_PREFIX));
    // Oldest answers go first when the cap is reached.
    names.slice(0, Math.max(0, names.length - STORE_MAX + 1)).forEach((name) => sessionStorage.removeItem(name));
    sessionStorage.setItem(STORE_PREFIX + hashOf(key), JSON.stringify(path));
  } catch {
    // Storage full or blocked: the in-memory copy still serves this visit.
  }
}

/** Forgets every stored route. Called on logout: where a person went is not for the next user of this browser. */
export function clearRoadCache() {
  cache.clear();
  failedAt.clear();
  try {
    Object.keys(sessionStorage).filter((name) => name.startsWith(STORE_PREFIX)).forEach((name) => sessionStorage.removeItem(name));
  } catch {
    // Nothing stored that could be cleared.
  }
}
