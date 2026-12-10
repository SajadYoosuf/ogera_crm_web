import { coordKey } from "./fieldMapModel";

// A resolved label for one coordinate. `text` is null when the lookup failed.
export type Address = { key: string; text: string | null };

const geocodeCache = new Map<string, string>();
let lastGeocodeFetch = 0;

/**
 * Returns a street-level label ("Road, Area, Town"), or null when the lookup failed.
 * Failures are not cached, so they can be retried later. Requests are spaced 1.1 s apart (Nominatim's usage policy).
 */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const key = coordKey(lat, lng);
  if (geocodeCache.has(key)) return geocodeCache.get(key)!;

  const wait = Math.max(0, 1100 - (Date.now() - lastGeocodeFetch));
  if (wait) await new Promise<void>((r) => setTimeout(r, wait));
  lastGeocodeFetch = Date.now();

  try {
    // zoom=18 resolves to the nearest road/building rather than the whole village.
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`, {
      headers: { "Accept-Language": "en" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { address?: Record<string, string>; display_name?: string };
    const addr = data.address ?? {};
    // Street first: the road is what distinguishes two pings in the same village.
    const street = addr.road || addr.pedestrian || addr.path;
    const area = addr.neighbourhood || addr.suburb || addr.village || addr.hamlet || addr.locality;
    const town = addr.city || addr.town || addr.municipality || addr.county;
    const parts = [street, area, town].filter((part): part is string => Boolean(part));
    const unique = parts.filter((part, index) => parts.indexOf(part) === index);
    const result = unique.join(", ") || (data.display_name ?? "").split(",").slice(0, 3).join(",").trim();
    geocodeCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

/** Text for an address entry: "Finding address…" while the lookup is pending, a note when it failed. */
export const addressLabel = (entry: Address | undefined) => (entry === undefined ? "Finding address…" : entry.text ?? "Address unavailable");
