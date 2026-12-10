"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getDayTimeline, listLiveStaff, type DayTimeline, type LiveStaff, type RoutePoint, type StaffState, type TimelineEvent } from "@/lib/api/staff-locations";
import { formatTime, MissingLocationAlert } from "./MissingLocationAlert";

// ── constants ────────────────────────────────────────────────────────────────

const STATE_STYLE: Record<StaffState, { color: string; opacity: number; label: string }> = {
  moving: { color: "#16a34a", opacity: 1, label: "Moving" },
  idle: { color: "#d97706", opacity: 1, label: "Idle" },
  connection_lost: { color: "#9ca3af", opacity: 0.5, label: "Connection lost" },
};

const MISSING_STYLE = { color: "#dc2626", opacity: 1, label: "Location not received" };

const memberStyle = (member: LiveStaff) =>
  member.missingSince ? MISSING_STYLE : STATE_STYLE[member.state];

const statusLine = (member: LiveStaff) =>
  member.missingSince
    ? `${MISSING_STYLE.label} since ${formatTime(member.missingSince)}`
    : `${STATE_STYLE[member.state].label} · ${formatTime(member.recordedAt)}`;

const EVENT_STYLE: Record<TimelineEvent["type"], { color: string; label: string }> = {
  contact_added: { color: "#0d9488", label: "Contact added" },
  lead_added: { color: "#7c3aed", label: "Lead added" },
  field_visit: { color: "#ea580c", label: "Field visit" },
  activity: { color: "#6b7280", label: "Activity" },
};

// ── date helpers ─────────────────────────────────────────────────────────────

type ViewMode = "day" | "week" | "month";

const todayIst = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

// Use local date parts to avoid UTC-offset problems
const toLocalDate = (str: string): Date => {
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const fromLocalDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const addDays = (str: string, n: number): string => {
  const d = toLocalDate(str);
  d.setDate(d.getDate() + n);
  return fromLocalDate(d);
};

function getWeekDays(dateStr: string): string[] {
  const d = toLocalDate(dateStr);
  const dow = d.getDay(); // 0=Sun
  const offset = dow === 0 ? -6 : 1 - dow; // start on Monday
  const mon = new Date(d);
  mon.setDate(d.getDate() + offset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(mon);
    day.setDate(mon.getDate() + i);
    return fromLocalDate(day);
  });
}

const WEEKDAY_LABELS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getMonthMeta(dateStr: string) {
  const d = toLocalDate(dateStr);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed
  const dow = new Date(year, month, 1).getDay(); // 0=Sun
  const offset = dow === 0 ? 6 : dow - 1; // Mon-start grid offset
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { year, month, offset, daysInMonth };
}

// ── reverse geocoding ────────────────────────────────────────────────────────

// Coordinates rounded to ~11 m: GPS jitter on a standing phone does not trigger a new lookup.
const coordKey = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

// A resolved label for one coordinate. `text` is null when the lookup failed.
type Address = { key: string; text: string | null };

const geocodeCache = new Map<string, string>();
let lastGeocodeFetch = 0;

/**
 * Returns a street-level label ("Road, Area, Town"), or null when the lookup failed.
 * Failures are not cached, so they can be retried later.
 */
async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const key = coordKey(lat, lng);
  if (geocodeCache.has(key)) return geocodeCache.get(key)!;

  const wait = Math.max(0, 1100 - (Date.now() - lastGeocodeFetch));
  if (wait) await new Promise<void>((r) => setTimeout(r, wait));
  lastGeocodeFetch = Date.now();

  try {
    // zoom=18 resolves to the nearest road/building rather than the whole village.
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`,
      { headers: { "Accept-Language": "en" } },
    );
    if (!res.ok) return null;
    const data = await res.json() as { address?: Record<string, string>; display_name?: string };
    const addr = data.address ?? {};
    // Street first: the road is what distinguishes two pings in the same village.
    const street = addr.road || addr.pedestrian || addr.path;
    const area = addr.neighbourhood || addr.suburb || addr.village || addr.hamlet || addr.locality;
    const town = addr.city || addr.town || addr.municipality || addr.county;
    const parts = [street, area, town].filter((part): part is string => Boolean(part));
    const unique = parts.filter((part, index) => parts.indexOf(part) === index);
    const result =
      unique.join(", ") ||
      (data.display_name ?? "").split(",").slice(0, 3).join(",").trim();
    geocodeCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

// ── timeline helpers ─────────────────────────────────────────────────────────

type TimelineItem =
  | { kind: "event"; data: TimelineEvent }
  | { kind: "location"; data: RoutePoint };


// ── utilities ────────────────────────────────────────────────────────────────

const entityHref = (entityType: TimelineEvent["entity_type"]) =>
  entityType === "contact" ? "/dashboard/contacts" : "/dashboard/leads";

// ── DateNav sub-component ────────────────────────────────────────────────────

function DateNav({
  mode,
  date,
  onDate,
  onMode,
}: {
  mode: ViewMode;
  date: string;
  onDate: (d: string) => void;
  onMode: (m: ViewMode) => void;
}) {
  const today = todayIst();
  const wdays = getWeekDays(date);
  const { year, month, offset, daysInMonth } = getMonthMeta(date);

  return (
    <div className="space-y-2">
      {/* Mode selector tabs */}
      <div className="flex gap-0.5 rounded-[8px] bg-[#F3F6F4] p-0.5">
        {(["day", "week", "month"] as ViewMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onMode(m)}
            className={`flex-1 rounded-[6px] py-1 text-[11px] font-semibold capitalize transition-colors ${
              mode === m
                ? "bg-white text-[#1A1C21] shadow-sm"
                : "text-[#6B7080] hover:text-[#1A1C21]"
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Week: 7-day strip with prev/next */}
      {mode === "week" && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onDate(addDays(wdays[0], -7))}
              aria-label="Previous week"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#6B7080] hover:bg-[#EAF4EF]"
            >
              ‹
            </button>
            <span className="truncate text-center text-[10.5px] font-semibold text-[#1A1C21]">
              {toLocalDate(wdays[0]).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              {" – "}
              {toLocalDate(wdays[6]).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </span>
            <button
              type="button"
              onClick={() => onDate(addDays(wdays[0], 7))}
              disabled={wdays[6] >= today}
              aria-label="Next week"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#6B7080] hover:bg-[#EAF4EF] disabled:opacity-30"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label} className="text-center text-[9px] font-medium text-[#9CA3AF]">
                {label}
              </span>
            ))}
            {wdays.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDate(d)}
                disabled={d > today}
                className={`min-h-[28px] rounded-[5px] text-[11px] font-medium transition-colors ${
                  d === date
                    ? "bg-[#16a34a] text-white"
                    : d > today
                    ? "cursor-default text-[#D1D5DB]"
                    : "text-[#1A1C21] hover:bg-[#EAF4EF]"
                }`}
              >
                {toLocalDate(d).getDate()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Month: calendar grid with prev/next */}
      {mode === "month" && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onDate(fromLocalDate(new Date(year, month - 1, 1)))}
              aria-label="Previous month"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#6B7080] hover:bg-[#EAF4EF]"
            >
              ‹
            </button>
            <span className="text-[11px] font-semibold text-[#1A1C21]">
              {MONTH_NAMES[month]} {year}
            </span>
            <button
              type="button"
              onClick={() => onDate(fromLocalDate(new Date(year, month + 1, 1)))}
              disabled={fromLocalDate(new Date(year, month + 1, 1)) > today}
              aria-label="Next month"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#6B7080] hover:bg-[#EAF4EF] disabled:opacity-30"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label} className="text-center text-[9px] font-medium text-[#9CA3AF]">
                {label}
              </span>
            ))}
            {Array.from({ length: offset }, (_, i) => <span key={`off-${i}`} />)}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const d = fromLocalDate(new Date(year, month, i + 1));
              const isToday = d === today;
              const isFuture = d > today;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onDate(d)}
                  disabled={isFuture}
                  className={`min-h-[26px] rounded-[5px] text-[11px] font-medium transition-colors ${
                    d === date
                      ? "bg-[#16a34a] text-white"
                      : isToday
                      ? "text-[#16a34a] ring-1 ring-[#16a34a]"
                      : isFuture
                      ? "cursor-default text-[#D1D5DB]"
                      : "text-[#1A1C21] hover:bg-[#EAF4EF]"
                  }`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── FitMap ───────────────────────────────────────────────────────────────────

function FitMap({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }, [map, points]);
  return null;
}

// ── main component ────────────────────────────────────────────────────────────

type Props = { initialUserId?: number | null; initialDate?: string | null };

export default function StaffLiveMap({ initialUserId = null, initialDate = null }: Props) {
  const { token } = useAuth();
  // Next keeps visited pages alive but hidden, and Leaflet cannot reattach to its container after being hidden.
  // So the map exists only while the page is shown: hiding unmounts it, showing builds a fresh one. The data is kept.
  const [mapShown, setMapShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount the map only while the page is shown
    setMapShown(true);
    return () => setMapShown(false);
  }, []);
  const [staff, setStaff] = useState<LiveStaff[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialUserId);
  const [date, setDate] = useState(initialDate ?? todayIst());
  const [viewMode, setViewMode] = useState<ViewMode>("day");
  const [timeline, setTimeline] = useState<DayTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(initialUserId !== null);
  const [error, setError] = useState<string | null>(null);
  const [staffAddresses, setStaffAddresses] = useState<Record<number, Address>>({});
  const [routeAddresses, setRouteAddresses] = useState<Record<string, Address>>({});
  // Last coordinate key geocoded per staff member; a new key means they moved.
  const geocodedKeys = useRef<Map<number, string>>(new Map());
  const routeGeocodedKeys = useRef<Set<string>>(new Set());
  const geocodeQueue = useRef<Promise<void>>(Promise.resolve());

  // Live staff polling (20s interval)
  useEffect(() => {
    if (!token) return;
    const loadLive = () =>
      listLiveStaff(token)
        .then((data) => { setStaff(data); setError(null); })
        .catch((caught) =>
          setError(caught instanceof ApiError ? caught.message : "Unable to load staff locations."),
        )
        .finally(() => setLoading(false));
    loadLive();
    const timer = window.setInterval(loadLive, 20_000);
    return () => window.clearInterval(timer);
  }, [token]);

  // Queue reverse geocoding for new staff with GPS
  useEffect(() => {
    for (const member of staff) {
      if (member.latitude === null || member.longitude === null) continue;
      const { latitude, longitude, userId } = member;
      const key = coordKey(latitude, longitude);
      if (geocodedKeys.current.get(userId) === key) continue;
      geocodedKeys.current.set(userId, key);
      geocodeQueue.current = geocodeQueue.current.then(async () => {
        const text = await reverseGeocode(latitude, longitude);
        // A failed lookup is forgotten so the next poll retries it.
        if (text === null && geocodedKeys.current.get(userId) === key) geocodedKeys.current.delete(userId);
        setStaffAddresses((prev) => ({ ...prev, [userId]: { key, text } }));
      });
    }
  }, [staff]);

  // Day timeline
  useEffect(() => {
    if (!token || selectedId === null) return;
    let cancelled = false;
    getDayTimeline(token, selectedId, date)
      .then((data) => { if (!cancelled) { setTimeline(data); setError(null); } })
      .catch((caught) => {
        if (!cancelled) {
          setTimeline(null);
          setError(caught instanceof ApiError ? caught.message : "Unable to load the day timeline.");
        }
      })
      .finally(() => { if (!cancelled) setTimelineLoading(false); });
    return () => { cancelled = true; };
  }, [token, selectedId, date]);

  const selectUser = (userId: number | null) => {
    setSelectedId(userId);
    setTimeline(null);
    setTimelineLoading(userId !== null);
  };

  const handleDate = (day: string) => {
    setDate(day);
    setTimeline(null);
    setTimelineLoading(selectedId !== null);
  };

  const missing = staff.filter((m) => m.missingSince);

  const selected = staff.find((m) => m.userId === selectedId) ?? null;
  const shownTimeline = selected ? timeline : null;

  useEffect(() => {
    if (!shownTimeline) return;
    for (const point of shownTimeline.route) {
      const key = coordKey(point.latitude, point.longitude);
      if (routeGeocodedKeys.current.has(key)) continue;
      routeGeocodedKeys.current.add(key);
      const { latitude, longitude } = point;
      geocodeQueue.current = geocodeQueue.current.then(async () => {
        const text = await reverseGeocode(latitude, longitude);
        // A failed lookup is forgotten so reopening the day retries it.
        if (text === null) routeGeocodedKeys.current.delete(key);
        setRouteAddresses((prev) => ({ ...prev, [key]: { key, text } }));
      });
    }
  }, [shownTimeline]);

  // The address shown for a staff member, only while it still matches their current position.
  const staffAddress = (member: LiveStaff): Address | undefined => {
    const entry = staffAddresses[member.userId];
    if (!entry || member.latitude === null || member.longitude === null) return undefined;
    return entry.key === coordKey(member.latitude, member.longitude) ? entry : undefined;
  };

  // Text for an address entry; "Locating…" while a lookup is pending, a note when it failed.
  const addressLabel = (entry: Address | undefined) =>
    entry === undefined ? "Locating…" : entry.text ?? "Address unavailable";

  const routePoints = useMemo(
    () =>
      (shownTimeline?.route ?? []).map(
        (p) => [p.latitude, p.longitude] as [number, number],
      ),
    [shownTimeline],
  );

  const mapPoints = useMemo(() => {
    if (selected && routePoints.length) return routePoints;
    return staff.flatMap((m) =>
      m.latitude !== null && m.longitude !== null
        ? [[m.latitude, m.longitude] as [number, number]]
        : [],
    );
  }, [routePoints, selected, staff]);

  // Merge sampled location pings + events into one chronological list
  const mergedTimeline = useMemo<TimelineItem[]>(() => {
    if (!shownTimeline) return [];
    const locationItems: TimelineItem[] = shownTimeline.route.map((p) => ({ kind: "location", data: p }));
    const eventItems: TimelineItem[] = shownTimeline.events.map((e) => ({
      kind: "event",
      data: e,
    }));
    return [...locationItems, ...eventItems].sort((a, b) => {
      const ta = a.kind === "event" ? a.data.timestamp : a.data.recordedAt;
      const tb = b.kind === "event" ? b.data.timestamp : b.data.recordedAt;
      return ta < tb ? -1 : ta > tb ? 1 : 0;
    });
  }, [shownTimeline]); // addresses resolve into routeAddresses state which triggers re-render

  const pinnedEvents = (shownTimeline?.events ?? []).filter(
    (e) => e.lat !== null && e.lng !== null,
  );

  return (
    <div className="flex flex-col gap-4">
      <style>{`
        @keyframes staff-pulse { 0%,100% { stroke-opacity: 1 } 50% { stroke-opacity: 0.25 } }
        .staff-moving { animation: staff-pulse 1.6s ease-in-out infinite; }
        .leaflet-popup-content-wrapper { border-radius: 10px !important; box-shadow: 0 4px 16px rgba(0,0,0,0.12) !important; padding: 0 !important; }
        .leaflet-popup-content { margin: 10px 12px !important; }
        .leaflet-popup-tip-container { margin-top: -1px; }
      `}</style>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <MissingLocationAlert staff={missing} onSelect={selectUser} />

      <section className="grid min-h-[620px] overflow-hidden rounded-[18px] lg:h-[680px] border border-[#E5E7EA] bg-white lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* ── Sidebar ── */}
        <aside className="order-2 overflow-y-auto border-t border-[#EFEFF2] lg:order-1 lg:flex lg:flex-col lg:overflow-hidden lg:border-r lg:border-t-0">

          {/* Team locations header */}
          <div className="flex shrink-0 items-center justify-between px-4 pb-2 pt-4">
            <h2 className="text-[14.5px] font-bold text-[#1A1C21]">Team locations</h2>
            <span className="text-[11.5px] text-[#8A8F9C]">{staff.length} staff</span>
          </div>

          {/* Staff list – min 100px tall, scrollable up to 260px on desktop */}
          <div className="min-h-[100px] px-4 pb-2 lg:max-h-[260px] lg:overflow-y-auto lg:flex-shrink-0">
            {loading && (
              <p className="p-3 text-sm text-gray-500">Loading locations…</p>
            )}
            {!loading && staff.length === 0 && (
              <p className="p-3 text-sm text-gray-500">
                No field staff have reported a location yet.
              </p>
            )}
            <div className="space-y-2">
              {staff.map((member) => {
                const style = memberStyle(member);
                const active = member.userId === selectedId;
                const address = staffAddress(member);
                return (
                  <button
                    key={member.userId}
                    type="button"
                    onClick={() => selectUser(member.userId)}
                    className={`flex w-full items-start gap-3 rounded-[10px] border p-3 text-left transition-colors ${
                      active
                        ? "border-[#BFE5D2] bg-[#EAF4EF]"
                        : "border-[#EFEFF2] hover:border-[#BFE5D2] hover:bg-[#F7FBF8]"
                    }`}
                  >
                    <span
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: style.color, opacity: style.opacity }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-[#1A1C21]">
                        {member.name}
                      </span>
                      <span
                        className={`block text-[11.5px] ${member.missingSince ? "font-semibold text-red-700" : "text-[#6B7080]"}`}
                      >
                        {statusLine(member)}
                      </span>
                      {member.latitude !== null && (
                        <span
                          className={`mt-0.5 block truncate text-[10.5px] ${address?.text ? "text-[#9CA3AF]" : "text-[#C4C9D4]"}`}
                        >
                          {addressLabel(address)}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend row */}
          <div className="flex shrink-0 flex-wrap gap-3 border-t border-[#EFEFF2] px-4 py-3 text-[11.5px] text-[#6B7080]">
            {[...Object.values(STATE_STYLE), MISSING_STYLE].map((style) => (
              <span key={style.label} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: style.color, opacity: style.opacity }}
                />
                {style.label}
              </span>
            ))}
          </div>

          {/* Selected staff day panel */}
          {selected && (
            <div className="border-t border-[#EFEFF2] px-4 py-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto overscroll-contain">
              <h3 className="mb-3 text-[13.5px] font-bold text-[#1A1C21]">{selected.name}</h3>

              <DateNav
                mode={viewMode}
                date={date}
                onDate={handleDate}
                onMode={setViewMode}
              />

              <div className="mt-3">
                {timelineLoading && (
                  <p className="text-xs text-gray-500">Loading timeline…</p>
                )}
                {!timelineLoading && shownTimeline && mergedTimeline.length === 0 && (
                  <p className="text-xs text-gray-500">No activity logged on this day.</p>
                )}
                <ol className="space-y-1.5">
                  {mergedTimeline.map((item, index) => {
                    if (item.kind === "event") {
                      const event = item.data;
                      return (
                        <li key={`event-${event.entity_id}-${index}`}>
                          <Link
                            href={entityHref(event.entity_type)}
                            className="flex gap-2 rounded-[8px] border border-[#EFEFF2] p-2 text-xs hover:bg-[#F7FBF8]"
                          >
                            <span
                              className="mt-1 h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: EVENT_STYLE[event.type].color }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold text-[#1A1C21]">
                                {formatTime(event.timestamp)} · {EVENT_STYLE[event.type].label}
                              </span>
                              <span className="block truncate text-[#6B7080]">{event.label}</span>
                              {event.lat === null && (
                                <span className="block text-[10.5px] text-[#9CA3AF]">No GPS match</span>
                              )}
                            </span>
                          </Link>
                        </li>
                      );
                    }

                    // Location ping
                    const point = item.data;
                    const key = coordKey(point.latitude, point.longitude);
                    const address = routeAddresses[key];
                    const stateStyle = STATE_STYLE[point.state as StaffState] ?? STATE_STYLE.idle;
                    return (
                      <li key={`loc-${point.recordedAt}-${index}`}>
                        <div className="flex gap-2 rounded-[8px] border border-[#F0F4F2] bg-[#FAFCFB] p-2 text-xs">
                          <span
                            className="mt-1 h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: stateStyle.color, opacity: stateStyle.opacity }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-[#1A1C21]">
                              {formatTime(point.recordedAt)} · {stateStyle.label}
                            </span>
                            {address?.text ? (
                              <span className="block truncate text-[#6B7080]">{address.text}</span>
                            ) : (
                              <span className="block text-[10.5px] text-[#C4C9D4]">{addressLabel(address)}</span>
                            )}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          )}
        </aside>

        {/* ── Map ── */}
        <div className="relative order-1 min-h-[430px] lg:order-2">
          {mapShown && <MapContainer
            center={[11.2588, 75.7804]}
            zoom={9}
            className="h-full min-h-[430px] w-full"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitMap points={mapPoints} />

            {/* Live staff markers */}
            {staff
              .filter((m) => m.latitude !== null && m.longitude !== null)
              .map((member) => {
                const style = memberStyle(member);
                const address = staffAddress(member);
                return (
                  <CircleMarker
                    key={member.userId}
                    center={[member.latitude!, member.longitude!]}
                    radius={member.userId === selectedId ? 11 : 8}
                    pathOptions={{
                      color: style.color,
                      fillColor: style.color,
                      fillOpacity: 0.85 * style.opacity,
                      opacity: style.opacity,
                      weight: member.userId === selectedId ? 4 : 2,
                      className: !member.missingSince && member.state === "moving" ? "staff-moving" : undefined,
                    }}
                    eventHandlers={{ click: () => selectUser(member.userId) }}
                  >
                    <Popup>
                      <div className="text-[12px]">
                        <div className="font-semibold text-[#1A1C21]">{member.name}</div>
                        <div className="text-[#6B7080]">
                          {statusLine(member)}
                        </div>
                        {member.latitude !== null && (
                          <div className="mt-1 text-[11px] text-[#9CA3AF]">{addressLabel(address)}</div>
                        )}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}

            {/* Route polyline */}
            {selected && routePoints.length > 1 && (
              <Polyline
                positions={routePoints}
                pathOptions={{
                  color: STATE_STYLE[selected.state].color,
                  weight: 4,
                  opacity: 0.7,
                }}
              />
            )}

            {/* Event pins with info popups */}
            {pinnedEvents.map((event, index) => (
              <CircleMarker
                key={`event-${event.type}-${event.entity_id}-${index}`}
                center={[event.lat!, event.lng!]}
                radius={8}
                pathOptions={{
                  color: "#ffffff",
                  fillColor: EVENT_STYLE[event.type].color,
                  fillOpacity: 1,
                  weight: 2.5,
                }}
              >
                <Popup>
                  <div className="min-w-[150px] text-[12px]">
                    <div className="mb-1 flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: EVENT_STYLE[event.type].color }}
                      />
                      <span className="font-semibold text-[#1A1C21]">
                        {EVENT_STYLE[event.type].label}
                      </span>
                    </div>
                    <div className="font-medium text-[#1A1C21]">{event.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#6B7080]">
                      {formatTime(event.timestamp)}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>}
        </div>
      </section>
    </div>
  );
}
