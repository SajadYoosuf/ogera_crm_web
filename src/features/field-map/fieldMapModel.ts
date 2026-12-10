import type { DayTimeline, LiveStaff, RoutePoint, StaffState, TimelineEvent } from "@/lib/api/staff-locations";
import { formatTime } from "./MissingLocationAlert";

/*
 * Field map: what the page shows, worked out from the API data. No React here, so it can be tested on its own.
 */

// ── status ───────────────────────────────────────────────────────────────────

export type StatusKey = StaffState | "missing";

/** Colours are the theme's success / warning / navy / danger tones, as hex because Leaflet draws with them. */
export const STATUS: Record<StatusKey, { label: string; short: string; color: string; soft: string }> = {
  moving: { label: "Moving", short: "Moving", color: "#17703f", soft: "#e6f5ec" },
  idle: { label: "Idle", short: "Idle", color: "#8a5200", soft: "#fdf3dc" },
  connection_lost: { label: "Connection lost", short: "Signal lost", color: "#7a8ca6", soft: "#f2f6fb" },
  missing: { label: "Location not received", short: "No location", color: "#b42318", soft: "#fdecea" },
};

export const STATUS_ORDER: StatusKey[] = ["moving", "idle", "connection_lost", "missing"];

export const statusOf = (member: LiveStaff): StatusKey => (member.missingSince ? "missing" : member.state);

export const statusLine = (member: LiveStaff) =>
  member.missingSince
    ? `${STATUS.missing.label} since ${formatTime(member.missingSince)}`
    : `${STATUS[member.state].label} · ${formatTime(member.recordedAt)}`;

export const hasPosition = (member: LiveStaff): member is LiveStaff & { latitude: number; longitude: number } =>
  member.latitude !== null && member.longitude !== null;

export const initials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const EVENT_STYLE: Record<TimelineEvent["type"], { color: string; label: string }> = {
  contact_added: { color: "#0f766e", label: "Contact added" },
  lead_added: { color: "#6d28d9", label: "Lead added" },
  field_visit: { color: "#c2410c", label: "Field visit" },
  activity: { color: "#557392", label: "Activity" },
};

export const entityHref = (entityType: TimelineEvent["entity_type"]) =>
  entityType === "contact" ? "/dashboard/contacts" : "/dashboard/leads";

// ── dates (India time is the business day) ───────────────────────────────────

export const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export const shiftDay = (key: string, days: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
};

// ── geography ────────────────────────────────────────────────────────────────

/** Coordinates rounded to ~11 m: GPS jitter on a standing phone does not trigger a new address lookup. */
export const coordKey = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

/** Metres between two points (haversine). */
export function distanceM(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const formatDistance = (metres: number) =>
  metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(metres < 10_000 ? 1 : 0)} km`;

export const formatDuration = (ms: number) => {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};

// ── the day, as stops and moves ──────────────────────────────────────────────

/** Pings closer than this to where a stop began belong to the same stop. */
const STOP_RADIUS_M = 150;

export type DayEntry =
  | { kind: "stop"; id: string; start: RoutePoint; end: RoutePoint; pings: number }
  | { kind: "move"; id: string; start: RoutePoint; end: RoutePoint; pings: number; distance: number }
  | { kind: "event"; id: string; event: TimelineEvent };

const timeOf = (iso: string) => new Date(iso).getTime();

/**
 * A day's pings, read the way a person tells their day: where they stopped and for how long, where they moved,
 * and what they logged in between. Consecutive pings that stay near one spot become one stop; consecutive
 * "moving" pings become one move. Events keep their own place in time.
 */
export function buildDay(timeline: DayTimeline): DayEntry[] {
  const route = [...timeline.route].sort((a, b) => (a.recordedAt < b.recordedAt ? -1 : a.recordedAt > b.recordedAt ? 1 : 0));
  const segments: DayEntry[] = [];
  let current: Extract<DayEntry, { kind: "stop" | "move" }> | null = null;

  for (const point of route) {
    const moving = point.state === "moving";
    if (current?.kind === "stop" && !moving && distanceM(current.start, point) <= STOP_RADIUS_M) {
      current.end = point;
      current.pings += 1;
      continue;
    }
    if (current?.kind === "move" && moving) {
      current.distance += distanceM(current.end, point);
      current.end = point;
      current.pings += 1;
      continue;
    }
    if (current) segments.push(current);
    current = moving
      ? { kind: "move", id: `move-${point.recordedAt}`, start: point, end: point, pings: 1, distance: 0 }
      : { kind: "stop", id: `stop-${point.recordedAt}`, start: point, end: point, pings: 1 };
  }
  if (current) segments.push(current);
  const merged = foldPassingPings(segments as Extract<DayEntry, { kind: "stop" | "move" }>[]);

  const events: DayEntry[] = timeline.events.map((event, index) => ({ kind: "event", id: `event-${event.entity_type}-${event.entity_id}-${index}`, event }));
  const startOf = (entry: DayEntry) => timeOf(entry.kind === "event" ? entry.event.timestamp : entry.start.recordedAt);
  return [...merged, ...events].sort((a, b) => startOf(a) - startOf(b));
}

/**
 * A one-ping "stop" between two other places is a phone reporting "idle" in slow traffic, not a visit:
 * fold it into the move around it so the day reads as real stops and real journeys.
 */
function foldPassingPings(segments: Extract<DayEntry, { kind: "stop" | "move" }>[]): DayEntry[] {
  type Segment = Extract<DayEntry, { kind: "stop" | "move" }>;
  const out: Segment[] = [];
  segments.forEach((segment, index) => {
    const passing = segment.kind === "stop" && segment.pings === 1 && index > 0 && index < segments.length - 1;
    const next: Segment = passing ? { ...segment, kind: "move", distance: 0 } : { ...segment };
    const prev = out[out.length - 1];
    if (prev?.kind === "move") {
      // The way from the last moving ping to here was travelled too.
      prev.distance += distanceM(prev.end, next.start);
      if (next.kind === "move") {
        prev.distance += next.distance;
        prev.end = next.end;
        prev.pings += next.pings;
        return;
      }
    } else if (prev && next.kind === "move") {
      next.distance += distanceM(prev.end, next.start);
    }
    out.push(next);
  });
  return out;
}

export type DaySummary = { distance: number; firstSeen: string | null; lastSeen: string | null; visits: number; stops: number };

export function summarise(timeline: DayTimeline, entries: DayEntry[]): DaySummary {
  const route = [...timeline.route].sort((a, b) => (a.recordedAt < b.recordedAt ? -1 : 1));
  let distance = 0;
  for (let i = 1; i < route.length; i++) distance += distanceM(route[i - 1], route[i]);
  return {
    distance,
    firstSeen: route[0]?.recordedAt ?? null,
    lastSeen: route[route.length - 1]?.recordedAt ?? null,
    visits: timeline.events.length,
    stops: entries.filter((e) => e.kind === "stop" && timeOf(e.end.recordedAt) - timeOf(e.start.recordedAt) >= 5 * 60_000).length,
  };
}

export const durationOf = (entry: Extract<DayEntry, { kind: "stop" | "move" }>) =>
  timeOf(entry.end.recordedAt) - timeOf(entry.start.recordedAt);
