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
const ROUTE_URL = "https://routing.openstreetmap.de/routed-car/route/v1/driving";
const MAX_COORDS = 40; // the public server refuses long traces ("TooBig" at 84 points), so journeys go in pieces
const MIN_STEP_M = 12; // closer pings are GPS jitter, not travel
const RADIUS_M = 30; // how far from the road a ping may sit and still count as on it
const WIDE_RADIUS_M = 80; // second try for a stretch with a weak GPS signal
const MAX_SPLITS = 3; // a stretch that still does not match is cut in half this many times, so only its bad part stays straight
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
type Attempt = { road: RoadPath } | { fail: "nomatch" | "unreachable" };

const toLatLng = ([lng, lat]: [number, number]): LatLng => [lat, lng];

/** The shortest road path between two points. Used to join road pieces the matcher left apart, instead of a straight line. */
async function roadBetween(a: LatLng, b: LatLng, signal: AbortSignal): Promise<{ line: LatLng[]; distance: number } | null> {
  const coords = `${a[1].toFixed(6)},${a[0].toFixed(6)};${b[1].toFixed(6)},${b[0].toFixed(6)}`;
  try {
    const res = await fetch(`${ROUTE_URL}/${coords}?overview=full&geometries=geojson`, { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) });
    if (!res.ok) return null;
    const data = (await res.json()) as { code?: string; routes?: Matching[] };
    const route = data.code === "Ok" ? data.routes?.[0] : undefined;
    // A road cannot be much shorter than the straight line between its ends; if it is, it is not the same two places.
    if (!route || route.geometry.coordinates.length < 2 || route.distance < straightLength([a, b]) * 0.9) return null;
    return { line: route.geometry.coordinates.map(toLatLng), distance: route.distance };
  } catch {
    return null;
  }
}

async function matchChunk(points: LatLng[], radius: number, signal: AbortSignal): Promise<Attempt> {
  const coords = points.map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(";");
  const radiuses = points.map(() => radius).join(";");
  const url = `${MATCH_URL}/${coords}?overview=full&geometries=geojson&gaps=ignore&tidy=true&radiuses=${radiuses}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) });
    // "Too many requests" and server errors say nothing about this stretch: a different radius will not help.
    if (res.status === 429 || res.status >= 500) return { fail: "unreachable" };
    const data = (await res.json().catch(() => ({}))) as { code?: string; matchings?: Matching[] };
    if (data.code !== "Ok" || !data.matchings?.length) return { fail: res.ok || data.code ? "nomatch" : "unreachable" };
    // A trace the router cannot join in one piece comes back as several matchings. They are joined along the road
    // between their ends; only when even that fails is a straight bridge used, and the path is marked approximate.
    const line: LatLng[] = [];
    let distance = 0;
    let approximate = false;
    for (const matching of data.matchings) {
      const part = matching.geometry.coordinates.map(toLatLng);
      if (part.length === 0) continue;
      if (line.length) {
        const from = line[line.length - 1];
        const bridge = await roadBetween(from, part[0], signal);
        if (bridge) { line.push(...bridge.line); distance += bridge.distance; }
        else { distance += straightLength([from, part[0]]); approximate = true; }
      }
      line.push(...part);
      distance += matching.distance;
    }
    return line.length > 1 ? { road: { line, distance, approximate } } : { fail: "nomatch" };
  } catch {
    return { fail: "unreachable" };
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Asks again once after a short pause when the server could not be reached: the shared server answers "too many requests" in bursts. */
async function attempt(points: LatLng[], radius: number, signal: AbortSignal): Promise<Attempt> {
  const first = await matchChunk(points, radius, signal);
  if (!("fail" in first) || first.fail !== "unreachable" || signal.aborted) return first;
  await wait(1500);
  return signal.aborted ? first : matchChunk(points, radius, signal);
}

type Piece = RoadPath & { /** At least some of this stretch was put on a road. */ matched: boolean };

const straightPiece = (points: LatLng[]): Piece => ({ line: points, distance: straightLength(points), approximate: true, matched: false });

/**
 * The road path through one stretch of pings. A road cannot be shorter than the straight line. If it is, the router
 * skipped pings it could not place and the path would understate the trip, so that answer is not used.
 * When a stretch does not match, it is tried again with a wider reach for weak GPS, then cut in half so that only
 * the part that really cannot be matched stays a straight line. If the server cannot be reached nothing more is tried.
 */
async function matchPiece(points: LatLng[], signal: AbortSignal, splits = 0): Promise<Piece> {
  let reachable = true;
  for (const radius of [RADIUS_M, WIDE_RADIUS_M]) {
    const result = await attempt(points, radius, signal);
    if (signal.aborted) return straightPiece(points);
    if ("road" in result) {
      if (result.road.distance >= straightLength(points) * 0.9) return { ...result.road, matched: true };
      continue; // the router skipped pings: try again with a wider reach, then split
    }
    if (result.fail === "unreachable") { reachable = false; break; }
  }
  if (!reachable || points.length < 4 || splits >= MAX_SPLITS) return straightPiece(points);
  const middle = Math.floor(points.length / 2);
  const left = await matchPiece(points.slice(0, middle + 1), signal, splits + 1);
  const right = await matchPiece(points.slice(middle), signal, splits + 1);
  return {
    line: [...left.line, ...right.line.slice(1)],
    distance: left.distance + right.distance,
    approximate: left.approximate || right.approximate,
    matched: left.matched || right.matched,
  };
}

/**
 * The road path through a journey's points, or null when none of it could be put on a road (no connection, the
 * service refused, or there is nothing to match). Long journeys go in pieces that share their joining point.
 * A stretch that cannot be matched is drawn straight, and the path is then marked approximate.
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
    const piece = await matchPiece(clean.slice(from, from + MAX_COORDS), signal);
    if (signal.aborted) return null;
    if (piece.matched) matched += 1;
    line.push(...(line.length ? piece.line.slice(1) : piece.line));
    distance += piece.distance;
    approximate ||= piece.approximate;
  }
  if (matched === 0) { failedAt.set(key, Date.now()); return null; }
  const result: RoadPath = { line, distance, approximate };
  // A path with a straight stretch is not kept as final: it is tried again after a pause, and meanwhile not asked for.
  if (approximate) failedAt.set(key, Date.now());
  else { cache.set(key, result); writeStored(key, result); }
  return result;
}
