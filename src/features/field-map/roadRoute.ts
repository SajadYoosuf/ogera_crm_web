import type { RoutePoint } from "@/lib/api/staff-locations";
import { parseApiDate } from "@/lib/date-time";
import { distanceM } from "./fieldMapModel";
import { cache, failedAt, readStored, RETRY_AFTER_MS, writeStored } from "./roadCache";

/*
 * Road routes for the Field map. Phones report a GPS point every minute or so, and joining those points with
 * straight lines cuts across buildings and rivers. Here each journey is "map matched" to the road network, the way
 * Google Maps draws a trip, and the distance is the length of that road path. Without a connection to the routing
 * service the straight line and straight-line distance remain, and the caller can tell.
 */

export type LatLng = [number, number];
export type RoadPath = { line: LatLng[]; distance: number; /** Some stretch could not be put on a road and is drawn straight. */ approximate: boolean };

// OpenStreetMap's public OSRM server for cars and bikes. Browser-callable (CORS open) and free for light use.
const MATCH_URL = "https://routing.openstreetmap.de/routed-car/match/v1/driving";
const MAX_COORDS = 40; // the public server refuses long traces ("TooBig" at 84 points), so journeys go in pieces
const MIN_STEP_M = 12; // closer pings are GPS jitter, not travel
const RADIUS_M = 30; // how far from the road a ping may sit and still count as on it
const TIMEOUT_MS = 12_000;

const timeOf = (iso: string) => parseApiDate(iso)?.getTime() ?? 0;

export const sortRoute = (route: RoutePoint[]) => [...route].sort((a, b) => timeOf(a.recordedAt) - timeOf(b.recordedAt));

/**
 * The pings of one move, plus the ping just before it (where the person left) and just after it (where they arrived),
 * so the road path runs from stop to stop with no gap. `sorted` must come from `sortRoute`.
 */
export function movePoints(sorted: RoutePoint[], start: RoutePoint, end: RoutePoint): RoutePoint[] {
  const from = timeOf(start.recordedAt);
  const to = timeOf(end.recordedAt);
  let first = sorted.findIndex((p) => timeOf(p.recordedAt) >= from);
  if (first < 0) return [];
  let last = first;
  while (last + 1 < sorted.length && timeOf(sorted[last + 1].recordedAt) <= to) last += 1;
  if (first > 0) first -= 1;
  if (last < sorted.length - 1) last += 1;
  return sorted.slice(first, last + 1);
}

/** Straight-line length of a list of points, in metres. */
export function straightLength(points: LatLng[]) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distanceM({ latitude: points[i - 1][0], longitude: points[i - 1][1] }, { latitude: points[i][0], longitude: points[i][1] });
  return total;
}

/** Drops pings within a few metres of the last one kept; a phone standing still wanders and would add false km. */
export function thin(points: LatLng[]): LatLng[] {
  const kept: LatLng[] = [];
  points.forEach((point, index) => {
    const prev = kept[kept.length - 1];
    const isLast = index === points.length - 1;
    if (!prev || isLast || straightLength([prev, point]) >= MIN_STEP_M) kept.push(point);
  });
  return kept.length === 2 && straightLength(kept) < MIN_STEP_M ? [kept[0]] : kept;
}

type Matching = { distance: number; geometry: { coordinates: [number, number][] } };

async function matchChunk(points: LatLng[], signal: AbortSignal): Promise<RoadPath | null> {
  const coords = points.map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(";");
  const radiuses = points.map(() => RADIUS_M).join(";");
  const url = `${MATCH_URL}/${coords}?overview=full&geometries=geojson&gaps=ignore&tidy=true&radiuses=${radiuses}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) });
    if (!res.ok) return null;
    const data = (await res.json()) as { code?: string; matchings?: Matching[] };
    if (data.code !== "Ok" || !data.matchings?.length) return null;
    // A trace the router cannot join in one piece comes back as several matchings; they are joined with a straight bridge.
    const line: LatLng[] = [];
    let distance = 0;
    let bridged = false;
    for (const matching of data.matchings) {
      const part = matching.geometry.coordinates.map(([lng, lat]) => [lat, lng] as LatLng);
      if (part.length === 0) continue;
      if (line.length) { distance += straightLength([line[line.length - 1], part[0]]); bridged = true; }
      line.push(...part);
      distance += matching.distance;
    }
    return line.length > 1 ? { line, distance, approximate: bridged } : null;
  } catch {
    return null;
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Asks again once after a short pause: the shared server answers "too many requests" in bursts. */
async function matchChunkWithRetry(points: LatLng[], signal: AbortSignal) {
  const first = await matchChunk(points, signal);
  if (first || signal.aborted) return first;
  await wait(1500);
  return signal.aborted ? null : matchChunk(points, signal);
}

/**
 * The road path through a journey's points, or null when none of it could be put on a road (no connection, the
 * service refused, or there is nothing to match). Long journeys go in pieces that share their joining point.
 * A piece that fails is drawn straight.
 */
export async function matchToRoads(points: LatLng[], signal: AbortSignal): Promise<RoadPath | null> {
  const clean = thin(points);
  if (clean.length < 2) return null;
  const key = clean.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(";");
  const hit = cache.get(key) ?? readStored(key);
  if (hit) { cache.set(key, hit); return hit; }
  if (Date.now() - (failedAt.get(key) ?? 0) < RETRY_AFTER_MS) return null;

  const line: LatLng[] = [];
  let distance = 0;
  let approximate = false;
  let matched = 0;
  for (let from = 0; from < clean.length - 1; from += MAX_COORDS - 1) {
    const chunk = clean.slice(from, from + MAX_COORDS);
    const road = await matchChunkWithRetry(chunk, signal);
    if (signal.aborted) return null;
    // A road cannot be shorter than the straight line. If it is, the router skipped pings it could not place on a road
    // and the path would understate the trip, so this stretch stays a straight line and the day says it is approximate.
    if (road && road.distance >= straightLength(chunk) * 0.9) { matched += 1; line.push(...road.line); distance += road.distance; approximate ||= road.approximate; }
    else { line.push(...chunk); distance += straightLength(chunk); approximate = true; }
  }
  if (matched === 0) { failedAt.set(key, Date.now()); return null; }
  const result: RoadPath = { line, distance, approximate };
  // A path with a straight stretch is not kept as final: it is tried again after a pause, and meanwhile not asked for.
  if (approximate) failedAt.set(key, Date.now());
  else { cache.set(key, result); writeStored(key, result); }
  return result;
}
