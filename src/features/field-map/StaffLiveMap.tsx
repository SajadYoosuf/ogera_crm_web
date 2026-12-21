"use client";

import type { Map as LeafletMap } from "leaflet";
import { Maximize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { listAttendance, type AttendanceRow } from "@/lib/api/attendance";
import { ApiError } from "@/lib/api/auth";
import { getDayTimeline, listLiveStaff, type DayTimeline, type LiveStaff } from "@/lib/api/staff-locations";
import { DayPanel, TeamPanel } from "./FieldMapPanels";
import { buildDay, coordKey, hasPosition, stopNumbers, summarise, teamRows, todayIst, type TeamRow } from "./fieldMapModel";
import { reverseGeocode, type Address } from "./geocode";
import MapCanvas, { type FitRequest, type FocusRequest, type Insets, type LatLng, type RouteLine } from "./MapCanvas";
import { movePoints, sortRoute } from "./roadRoute";
import { roadKey, useRoadRoutes } from "./useRoadRoutes";
import { formatTime } from "./MissingLocationAlert";

/*
 * Field map. Large screens: the team list (or one person's day) in a panel beside a full-height map.
 * Phones and tablets: a full-screen map with the same panel in a bottom sheet that rests at about 45% height
 * and can be dragged or tapped open to nearly full height. The page itself never scrolls, so a finger on the
 * map always moves the map.
 */

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const LARGE = "(min-width: 1024px)";

function subscribeLarge(callback: () => void) {
  const query = window.matchMedia(LARGE);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}
/** Large screens get the side panel; phones and tablets the bottom sheet. Right on the first render (client only). */
function useIsLarge() {
  return useSyncExternalStore(subscribeLarge, () => window.matchMedia(LARGE).matches, () => true);
}

const timelinePoints = (data: DayTimeline): LatLng[] => [
  ...data.route.map((p) => [p.latitude, p.longitude] as LatLng),
  ...data.events.flatMap((e) => (e.lat !== null && e.lng !== null ? [[e.lat, e.lng] as LatLng] : [])),
];

type Props = { initialUserId?: number | null; initialDate?: string | null };

/** One shared empty list: a new [] on every render would restart the road-route effect in a loop. */
const NO_ROUTE: import("@/lib/api/staff-locations").RoutePoint[] = [];

export default function StaffLiveMap({ initialUserId = null, initialDate = null }: Props) {
  const { token } = useAuth();
  const large = useIsLarge();

  // Next keeps visited pages alive but hidden, and Leaflet cannot reattach to its container after being hidden.
  // So the map exists only while the page is shown: hiding unmounts it, showing builds a fresh one. The data is kept.
  const [mapShown, setMapShown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount the map only while the page is shown
    setMapShown(true);
    return () => setMapShown(false);
  }, []);

  const [staff, setStaff] = useState<LiveStaff[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(initialUserId);
  const [date, setDate] = useState(initialDate ?? todayIst());
  const [timeline, setTimeline] = useState<DayTimeline | null>(null);
  /** Who came in on the chosen day, kept with its date so another day's answer is never shown. */
  const [attendance, setAttendance] = useState<{ date: string; rows: AttendanceRow[]; error: string | null } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const isToday = date === todayIst();
  const [loading, setLoading] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(initialUserId !== null);
  const [error, setError] = useState<string | null>(null);
  const [dayError, setDayError] = useState<string | null>(null);
  const [staffAddresses, setStaffAddresses] = useState<Record<number, Address>>({});
  const [routeAddresses, setRouteAddresses] = useState<Record<string, Address>>({});
  const geocodedKeys = useRef<Map<number, string>>(new Map());
  const routeGeocodedKeys = useRef<Set<string>>(new Set());
  const geocodeQueue = useRef<Promise<void>>(Promise.resolve());

  // The map moves only when asked: a new person or day, a tapped entry, or "Fit all".
  const [fit, setFit] = useState<FitRequest>({ seq: 0, points: [] });
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const requestFit = useCallback((points: LatLng[]) => { if (points.length) setFit((f) => ({ seq: f.seq + 1, points })); }, []);
  const requestFocus = useCallback((point: LatLng) => setFocus((f) => ({ seq: (f?.seq ?? 0) + 1, point })), []);
  const staffRef = useRef<LiveStaff[]>([]);
  const fittedOnce = useRef(false);
  const selectedRef = useRef<number | null>(initialUserId);
  const [map, setMap] = useState<LeafletMap | null>(null);

  // Live positions, every 20 seconds.
  useEffect(() => {
    if (!token) return;
    const loadLive = () =>
      listLiveStaff(token)
        .then((data) => {
          staffRef.current = data;
          setStaff(data);
          setError(null);
          setUpdatedAt(new Date().toISOString());
          // The first time positions arrive, show everyone (unless a person was opened from a link).
          if (!fittedOnce.current && selectedRef.current === null) {
            fittedOnce.current = true;
            requestFit(data.filter(hasPosition).map((m) => [m.latitude, m.longitude] as LatLng));
          }
        })
        .catch((caught) => setError(caught instanceof ApiError ? caught.message : "Unable to load staff locations."))
        .finally(() => setLoading(false));
    loadLive();
    const timer = window.setInterval(loadLive, 20_000);
    return () => window.clearInterval(timer);
  }, [token, requestFit]);

  // Attendance for the chosen day; today's is refreshed as people check in and out.
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const load = () =>
      listAttendance(token, date)
        .then((rows) => { if (!cancelled) setAttendance({ date, rows, error: null }); })
        .catch((caught) => { if (!cancelled) setAttendance({ date, rows: [], error: caught instanceof ApiError ? caught.message : "Unable to load attendance." }); });
    load();
    const timer = date === todayIst() ? window.setInterval(load, 60_000) : null;
    return () => { cancelled = true; if (timer !== null) window.clearInterval(timer); };
  }, [token, date]);

  // Street names for live positions, one lookup at a time.
  useEffect(() => {
    for (const member of staff) {
      if (!hasPosition(member)) continue;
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

  // The selected person's day.
  useEffect(() => {
    if (!token || selectedId === null) return;
    let cancelled = false;
    getDayTimeline(token, selectedId, date)
      .then((data) => {
        if (cancelled) return;
        setTimeline(data);
        setDayError(null);
        const points = timelinePoints(data);
        const member = staffRef.current.find((m) => m.userId === selectedId);
        if (points.length) requestFit(points);
        else if (member && hasPosition(member)) requestFit([[member.latitude, member.longitude]]);
      })
      .catch((caught) => {
        if (!cancelled) {
          setTimeline(null);
          setDayError(caught instanceof ApiError ? caught.message : "Unable to load the day timeline.");
        }
      })
      .finally(() => { if (!cancelled) setTimelineLoading(false); });
    return () => { cancelled = true; };
  }, [token, selectedId, date, requestFit]);

  // Street names for the day's pings.
  useEffect(() => {
    if (!timeline) return;
    for (const point of timeline.route) {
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
  }, [timeline]);

  const [sheet, setSheet] = useState<"peek" | "full">("peek");

  const selectUser = (userId: number | null) => {
    selectedRef.current = userId;
    setSelectedId(userId);
    setTimeline(null);
    setActiveId(null);
    setDayError(null);
    setTimelineLoading(userId !== null);
    setSheet("peek");
    const member = isToday ? staffRef.current.find((m) => m.userId === userId) : undefined;
    if (member && hasPosition(member)) requestFocus([member.latitude, member.longitude]);
    if (userId === null) requestFit(staffRef.current.filter(hasPosition).map((m) => [m.latitude, m.longitude] as LatLng));
  };

  const handleDate = (day: string) => {
    setDate(day);
    setTimeline(null);
    setActiveId(null);
    setTimelineLoading(selectedId !== null);
  };

  const loaded = attendance?.date === date ? attendance : null;
  const rows = useMemo(() => teamRows(loaded?.rows ?? [], staff, isToday), [loaded, staff, isToday]);
  // Live positions belong to today only.
  const onMap = isToday ? staff : [];
  const selectedRow = rows.find((r) => r.userId === selectedId) ?? null;
  const dayEntries = useMemo(() => (timeline ? buildDay(timeline) : []), [timeline]);
  // Journeys fitted to roads: the line follows the street and the km is the road length, not the straight line between pings.
  const roads = useRoadRoutes(timeline?.route ?? NO_ROUTE, dayEntries);
  const entries = useMemo(
    () => dayEntries.map((e) => (e.kind === "move" && roads.paths[roadKey(e)] ? { ...e, distance: roads.paths[roadKey(e)].distance } : e)),
    [dayEntries, roads.paths],
  );
  const summary = useMemo(() => {
    if (!timeline || timeline.route.length + timeline.events.length === 0) return null;
    const base = summarise(timeline, entries);
    // The day's km is the sum of its journeys. Pings while standing still are not travel, so they add nothing.
    const onRoad = entries.some((e) => e.kind === "move" && roads.paths[roadKey(e)]);
    return onRoad ? { ...base, distance: entries.reduce((sum, e) => sum + (e.kind === "move" ? e.distance : 0), 0) } : base;
  }, [timeline, entries, roads.paths]);
  const routeLines = useMemo<RouteLine[]>(() => {
    const sorted = sortRoute(timeline?.route ?? []);
    return dayEntries.flatMap((e): RouteLine[] => {
      if (e.kind !== "move") return [];
      const road = roads.paths[roadKey(e)];
      if (road) return [{ id: e.id, positions: road.line, onRoad: true }];
      // Not fitted yet (or the service is down): the straight line stays so the journey is never missing.
      return [{ id: e.id, positions: movePoints(sorted, e.start, e.end).map((p) => [p.latitude, p.longitude] as LatLng), onRoad: false }];
    });
  }, [dayEntries, roads.paths, timeline]);

  const stops = useMemo(() => {
    const numbers = stopNumbers(entries);
    return entries.flatMap((e) => (e.kind === "stop" ? [{ id: e.id, number: numbers.get(e.id)!, point: [e.start.latitude, e.start.longitude] as LatLng, time: formatTime(e.start.recordedAt) }] : []));
  }, [entries]);

  const staffAddress = (member: LiveStaff): Address | undefined => {
    const entry = staffAddresses[member.userId];
    if (!entry || !hasPosition(member)) return undefined;
    return entry.key === coordKey(member.latitude, member.longitude) ? entry : undefined;
  };

  const fitAll = () => {
    if (selectedId !== null && timeline && timelinePoints(timeline).length) requestFit(timelinePoints(timeline));
    else requestFit(onMap.filter(hasPosition).map((m) => [m.latitude, m.longitude] as LatLng));
  };

  const addressOfRow = (row: TeamRow) => (row.member ? staffAddress(row.member) : undefined);

  const focusEntry = (id: string, point: LatLng) => {
    setActiveId(id);
    requestFocus(point);
    if (!large) setSheet("peek");
  };

  // ── bottom sheet (phones and tablets) ──
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [workspaceH, setWorkspaceH] = useState(0);
  useEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWorkspaceH(entry.contentRect.height));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const fullH = Math.max(0, workspaceH - 56);
  const peekH = Math.min(fullH, Math.max(232, Math.round(workspaceH * 0.44)));
  const [drag, setDrag] = useState<{ startY: number; startOffset: number; offset: number; moved: boolean } | null>(null);
  const restingOffset = sheet === "full" ? 0 : fullH - peekH;
  const offset = drag ? drag.offset : restingOffset;

  const onHandleDown = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ startY: e.clientY, startOffset: restingOffset, offset: restingOffset, moved: false });
  };
  const onHandleMove = (e: ReactPointerEvent<HTMLElement>) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, offset: Math.min(fullH - peekH, Math.max(0, drag.startOffset + dy)), moved: drag.moved || Math.abs(dy) > 6 });
  };
  const onHandleUp = () => {
    if (!drag) return;
    if (!drag.moved) setSheet((s) => (s === "full" ? "peek" : "full"));
    else setSheet(drag.offset < (fullH - peekH) / 2 ? "full" : "peek");
    setDrag(null);
  };

  const insets: Insets = large ? NO_INSETS : { top: 56, right: 56, bottom: peekH, left: 0 };

  const panel = selectedId !== null ? (
    <DayPanel
      row={selectedRow}
      date={date}
      onDate={handleDate}
      onBack={() => selectUser(null)}
      timeline={timeline}
      loading={timelineLoading}
      error={dayError}
      entries={entries}
      summary={summary}
      memberAddress={selectedRow ? addressOfRow(selectedRow) : undefined}
      routeAddress={(lat, lng) => routeAddresses[coordKey(lat, lng)]}
      activeId={activeId}
      onFocus={focusEntry}
    />
  ) : (
    <TeamPanel rows={rows} date={date} onDate={handleDate} loading={loading || !loaded} error={error ?? loaded?.error ?? null} onSelect={(id) => selectUser(id)} addressOf={addressOfRow} />
  );

  const control = "tap-square grid size-10 place-items-center bg-white text-navy-700 transition-colors hover:bg-navy-50 focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/40";

  return (
    <div ref={workspaceRef} className="relative flex min-h-0 flex-1 overflow-hidden">
      {large && (
        <aside aria-label="Field staff" className="relative z-[2] flex w-[23rem] shrink-0 flex-col border-r border-navy-200/70 bg-white/95 shadow-[1px_0_0_rgb(17_42_70/4%)] xl:w-[25rem]">
          {panel}
        </aside>
      )}

      <div className="relative min-w-0 flex-1 bg-navy-100">
        {mapShown && (
          <div className="absolute inset-0">
            <MapCanvas
              staff={onMap}
              selectedId={selectedId}
              onSelect={(id) => selectUser(id)}
              route={timeline?.route ?? []}
              lines={routeLines}
              events={timeline?.events ?? []}
              stops={stops}
              activeId={activeId}
              onStop={focusEntry}
              fit={fit}
              focus={focus}
              insets={insets}
              onReady={setMap}
            />
          </div>
        )}

        {/* Live status, top left */}
        {isToday && <div className="pointer-events-none absolute left-3 top-3 z-[2] flex items-center gap-2 rounded-full border border-navy-200/80 bg-white/95 px-3 py-1.5 text-[12.5px] text-navy-700 shadow-card backdrop-blur" role="status">
          <span aria-hidden="true" className="relative flex size-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-success-600 opacity-60 motion-reduce:animate-none" />
            <span className="relative size-2 rounded-full bg-success-600" />
          </span>
          <span className="font-medium">Live</span>
          {updatedAt && <span className="text-navy-500">· {formatTime(updatedAt)}</span>}
        </div>}

        {/* What the route line means, under the Live chip: fitting to roads, done, or the straight-line fallback */}
        {selectedId !== null && roads.progress.total > 0 && (
          <div role="status" className={`pointer-events-none absolute left-3 z-[2] max-w-[calc(100%-6rem)] rounded-2xl border border-navy-200/80 bg-white/95 px-3 py-1.5 text-[12px] leading-snug text-navy-600 shadow-card backdrop-blur ${isToday ? "top-14" : "top-3"}`}>
            {roads.progress.done < roads.progress.total
              ? `Fitting the route to roads… ${roads.progress.done} of ${roads.progress.total} trips`
              : roads.progress.failed > 0
                ? "Dotted lines are straight between GPS points: the road route could not be loaded"
                : "Solid line follows roads. Km is the road distance, so it is approximate."}
          </div>
        )}

        {/* Zoom and fit, top right: 40px on a mouse, 44px on touch */}
        <div className="absolute right-3 top-3 z-[2] flex flex-col gap-2">
          <div className="flex flex-col divide-y divide-navy-100 overflow-hidden rounded-control border border-navy-200/80 shadow-card">
            <button type="button" aria-label="Zoom in" onClick={() => map?.zoomIn()} className={control}><Plus aria-hidden="true" className="size-4" /></button>
            <button type="button" aria-label="Zoom out" onClick={() => map?.zoomOut()} className={control}><Minus aria-hidden="true" className="size-4" /></button>
          </div>
          <button type="button" aria-label={selectedId !== null ? "Fit the day's route" : "Fit all staff"} title={selectedId !== null ? "Fit the day's route" : "Fit all staff"} onClick={fitAll} className={`${control} rounded-control border border-navy-200/80 shadow-card`}>
            <Maximize2 aria-hidden="true" className="size-4" />
          </button>
        </div>

        {!large && (
          <section
            aria-label={selectedId !== null ? "Day details" : "Field staff"}
            className={`absolute inset-x-0 bottom-0 z-[3] flex flex-col rounded-t-[20px] border-t border-navy-200/70 bg-white shadow-[0_-8px_30px_rgb(17_42_70/14%)] ${drag ? "" : "transition-transform duration-300 ease-out motion-reduce:transition-none"}`}
            style={{ height: fullH, transform: `translateY(${offset}px)` }}
          >
            <button
              type="button"
              aria-label={sheet === "full" ? "Show more map" : "Show more of the list"}
              aria-expanded={sheet === "full"}
              onPointerDown={onHandleDown}
              onPointerMove={onHandleMove}
              onPointerUp={onHandleUp}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSheet((s) => (s === "full" ? "peek" : "full")); } }}
              className="tap flex h-7 w-full shrink-0 touch-none cursor-grab items-center justify-center active:cursor-grabbing focus-visible:outline-none focus-visible:[&>span]:bg-brand-600"
            >
              <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-navy-200" />
            </button>
            {/* Only the part above the fold is reachable while resting; the rest scrolls once the sheet is open. */}
            <div className="flex min-h-0 flex-col pb-[env(safe-area-inset-bottom)]" style={{ height: (sheet === "full" && !drag ? fullH : peekH) - 28 }}>
              {panel}
            </div>
          </section>
        )}
      </div>

      <style>{MAP_CSS}</style>
    </div>
  );
}

const MAP_CSS = `
.fm-map .leaflet-container { font: inherit; background: #e1e8f0; }
.fm-map .fm-tiles { filter: saturate(0.7) contrast(1.02); }
.fm-map .leaflet-control-attribution { font-size: 10px; background: rgb(255 255 255 / 0.8); border-top-left-radius: 6px; }
.fm-pin-wrap { background: none; border: 0; }
.fm-pin { box-sizing: border-box; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 9999px;
  background: #fff; border: 3px solid var(--c); color: #112a46; font-size: 12px; font-weight: 600; letter-spacing: 0.01em;
  box-shadow: 0 2px 6px rgb(17 42 70 / 25%); transition: transform 150ms ease; }
.fm-pin.fm-selected { border-width: 4px; font-size: 14px; box-shadow: 0 0 0 4px rgb(255 255 255 / 0.9), 0 4px 14px rgb(17 42 70 / 35%); }
.fm-pin.fm-connection_lost { opacity: 0.75; border-style: dashed; }
.fm-pin.fm-moving::after { content: ""; position: absolute; inset: -6px; border-radius: 9999px; border: 2px solid var(--c); animation: fm-ring 1.8s ease-out infinite; }
.fm-pin { position: relative; }
.leaflet-marker-icon:focus-visible .fm-pin, .leaflet-marker-icon:focus-visible .fm-event { outline: 3px solid #0e7a4f; outline-offset: 3px; }
.leaflet-marker-icon:focus { outline: none; }
.fm-event { display: block; width: 100%; height: 100%; border-radius: 9999px; background: var(--c); border: 3px solid #fff; box-shadow: 0 1px 4px rgb(17 42 70 / 35%); transform: scale(0.75); }
.fm-stop { box-sizing: border-box; display: grid; place-items: center; width: 100%; height: 100%; border-radius: 9999px; background: #8a5200;
  color: #fff; border: 2px solid #fff; font-size: 12px; font-weight: 700; box-shadow: 0 1px 4px rgb(17 42 70 / 35%); }
.fm-stop.fm-active { background: #112a46; transform: scale(1.25); }
.leaflet-marker-icon:focus-visible .fm-stop { outline: 3px solid #0e7a4f; outline-offset: 3px; }
.fm-map .leaflet-popup-content-wrapper { border-radius: 12px; box-shadow: 0 8px 24px rgb(17 42 70 / 18%); }
.fm-map .leaflet-popup-content { margin: 10px 14px; line-height: 1.35; }
.fm-popup-kicker { font-size: 11.5px; font-weight: 600; margin: 0; }
.fm-popup-title { font-size: 13.5px; font-weight: 600; color: #0a1b2e; margin: 2px 0 0; }
.fm-popup-meta { font-size: 12px; color: #557392; margin: 2px 0 0; }
.fm-popup-field { font-size: 12.5px; color: #112a46; margin: 8px 0 0; }
.fm-popup-field-label { display: block; font-size: 11px; font-weight: 600; color: #557392; }
.fm-popup-links { display: flex; gap: 14px; margin: 10px 0 0; font-size: 12.5px; font-weight: 600; }
.fm-popup-links a { color: #0e7a4f; text-decoration: none; }
.fm-popup-links a:hover { text-decoration: underline; }
@keyframes fm-ring { 0% { opacity: 0.7; transform: scale(0.9); } 100% { opacity: 0; transform: scale(1.35); } }
@media (prefers-reduced-motion: reduce) { .fm-pin.fm-moving::after { animation: none; opacity: 0.4; } .fm-pin { transition: none; } }
`;
