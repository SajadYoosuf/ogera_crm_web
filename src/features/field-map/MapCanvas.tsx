"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Fragment, useEffect, useMemo, useRef } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LiveStaff, RoutePoint, TimelineEvent } from "@/lib/api/staff-locations";
import { EVENT_STYLE, STATUS, hasPosition, initials, statusLine, statusOf } from "./fieldMapModel";
import { formatTime } from "./MissingLocationAlert";

export type LatLng = [number, number];
/** Space the panels cover on each side of the map, so fitting and focusing keep points in the visible part. */
export type Insets = { top: number; right: number; bottom: number; left: number };
export type FitRequest = { seq: number; points: LatLng[] };
export type FocusRequest = { seq: number; point: LatLng };

const DEFAULT_CENTER: LatLng = [11.2588, 75.7804];
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function staffIcon(member: LiveStaff, selected: boolean) {
  const status = statusOf(member);
  const size = selected ? 46 : 38;
  const label = `${member.name}, ${statusLine(member)}`;
  return L.divIcon({
    className: "fm-pin-wrap",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span class="fm-pin fm-${status}${selected ? " fm-selected" : ""}" style="--c:${STATUS[status].color}" role="img" aria-label="${escapeHtml(label)}">${escapeHtml(initials(member.name))}</span>`,
  });
}

function eventIcon(event: TimelineEvent) {
  return L.divIcon({
    className: "fm-pin-wrap",
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<span class="fm-event" style="--c:${EVENT_STYLE[event.type].color}" role="img" aria-label="${escapeHtml(`${EVENT_STYLE[event.type].label}: ${event.label}`)}"></span>`,
  });
}

/** One journey to draw: a road path (solid) or, until it is fitted to roads, the straight line between pings (dashed). */
export type RouteLine = { id: string; positions: LatLng[]; onRoad: boolean };

export type StopPin = { id: string; number: number; point: LatLng; time: string };

function stopIcon(stop: StopPin, active: boolean) {
  return L.divIcon({
    className: "fm-pin-wrap",
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<span class="fm-stop${active ? " fm-active" : ""}" role="img" aria-label="${escapeHtml(`Stop ${stop.number}, ${stop.time}`)}">${stop.number}</span>`,
  });
}

/** Hands the Leaflet map to the page, for the zoom buttons drawn outside it. */
function MapRef({ onReady }: { onReady: (map: L.Map | null) => void }) {
  const map = useMap();
  useEffect(() => { onReady(map); return () => onReady(null); }, [map, onReady]);
  return null;
}

/** Redraws the map whenever its box changes size (bottom sheet, sidebar collapse, rotation): no grey tiles. */
function ResizeWatcher() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    });
    observer.observe(container);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [map]);
  return null;
}

/** Fits the map only when asked (a new person, day or "Fit all"), never on the 20-second refresh, so a pan stays put. */
function FitController({ request, insets }: { request: FitRequest; insets: Insets }) {
  const map = useMap();
  const latest = useRef({ request, insets });
  useEffect(() => { latest.current = { request, insets }; });
  useEffect(() => {
    const { request: { points }, insets: pad } = latest.current;
    if (points.length === 0) return;
    const animate = !reducedMotion();
    if (points.length === 1) {
      // One point: centre it in the visible part of the map.
      const zoom = Math.max(map.getZoom(), 15);
      const target = map.unproject(map.project(points[0], zoom).add([(pad.right - pad.left) / 2, (pad.bottom - pad.top) / 2]), zoom);
      map.setView(target, zoom, { animate });
      return;
    }
    map.fitBounds(points, {
      paddingTopLeft: [pad.left + 48, pad.top + 48],
      paddingBottomRight: [pad.right + 48, pad.bottom + 48],
      maxZoom: 16,
      animate,
    });
    // Only a new request moves the map; the latest points and insets are read from the ref.
  }, [map, request.seq]);
  return null;
}

/** Moves to a tapped stop, move or visit, keeping it clear of the panel. */
function FocusController({ request, insets }: { request: FocusRequest | null; insets: Insets }) {
  const map = useMap();
  const latest = useRef({ request, insets });
  useEffect(() => { latest.current = { request, insets }; });
  useEffect(() => {
    const { request: focus, insets: pad } = latest.current;
    if (!focus) return;
    const zoom = Math.max(map.getZoom(), 16);
    const target = map.unproject(map.project(focus.point, zoom).add([(pad.right - pad.left) / 2, (pad.bottom - pad.top) / 2]), zoom);
    if (reducedMotion()) map.setView(target, zoom, { animate: false });
    else map.flyTo(target, zoom, { duration: 0.6 });
  }, [map, request?.seq]);
  return null;
}

type Props = {
  staff: LiveStaff[];
  selectedId: number | null;
  onSelect: (userId: number) => void;
  route: RoutePoint[];
  /** Journeys to draw. Without it, the pings are joined by one straight line. */
  lines?: RouteLine[];
  events: TimelineEvent[];
  stops: StopPin[];
  activeId: string | null;
  onStop: (id: string, point: LatLng) => void;
  fit: FitRequest;
  focus: FocusRequest | null;
  insets: Insets;
  onReady: (map: L.Map | null) => void;
};

export default function MapCanvas({ staff, selectedId, onSelect, route, lines, events, stops, activeId, onStop, fit, focus, insets, onReady }: Props) {
  const routeLine = useMemo(() => route.map((p) => [p.latitude, p.longitude] as LatLng), [route]);
  const pinned = events.filter((e): e is TimelineEvent & { lat: number; lng: number } => e.lat !== null && e.lng !== null);
  // The selected person is drawn last, so their marker sits on top of anyone close by.
  const placed = staff.filter(hasPosition).sort((a, b) => Number(a.userId === selectedId) - Number(b.userId === selectedId));

  return (
    <div className="fm-map isolate h-full w-full">
      <MapContainer center={DEFAULT_CENTER} zoom={9} zoomControl={false} bounceAtZoomLimits={false} className="h-full w-full" attributionControl>
        <TileLayer className="fm-tiles" attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MapRef onReady={onReady} />
        <ResizeWatcher />
        <FitController request={fit} insets={insets} />
        <FocusController request={focus} insets={insets} />

        {lines === undefined && routeLine.length > 1 && (
          <>
            <Polyline positions={routeLine} pathOptions={{ color: "#ffffff", weight: 8, opacity: 0.9, lineCap: "round", lineJoin: "round" }} interactive={false} />
            <Polyline positions={routeLine} pathOptions={{ color: "#0e7a4f", weight: 4, opacity: 0.9, lineCap: "round", lineJoin: "round" }} interactive={false} />
          </>
        )}
        {/* Road paths: a white casing under a solid line, like a navigation route. Unfitted journeys are dashed and lighter. */}
        {lines?.filter((line) => line.positions.length > 1).map((line) => (
          // The state is in the key so the line is redrawn: Leaflet would keep the old dash style when updating in place.
          <Fragment key={`${line.id}-${line.onRoad ? "road" : "straight"}`}>
            <Polyline positions={line.positions} pathOptions={{ color: "#ffffff", weight: line.onRoad ? 9 : 7, opacity: 0.95, lineCap: "round", lineJoin: "round" }} interactive={false} />
            <Polyline positions={line.positions} pathOptions={line.onRoad
              ? { color: "#0e7a4f", weight: 5, opacity: 1, lineCap: "round", lineJoin: "round" }
              : { color: "#0e7a4f", weight: 3, opacity: 0.7, dashArray: "2 8", lineCap: "round", lineJoin: "round" }} interactive={false} />
          </Fragment>
        ))}
        {route.length > 0 && (
          <CircleMarker center={routeLine[0]} radius={7} pathOptions={{ color: "#0e7a4f", weight: 3, fillColor: "#ffffff", fillOpacity: 1 }}>
            <Tooltip direction="top" offset={[0, -6]}>Start · {formatTime(route[0].recordedAt)}</Tooltip>
          </CircleMarker>
        )}

        {stops.map((stop) => (
          <Marker key={stop.id} position={stop.point} icon={stopIcon(stop, stop.id === activeId)} zIndexOffset={stop.id === activeId ? 900 : 100} keyboard
            title={`Stop ${stop.number}`} eventHandlers={{ click: () => onStop(stop.id, stop.point) }} />
        ))}

        {pinned.map((event, index) => (
          <Marker key={`${event.type}-${event.entity_id}-${index}`} position={[event.lat, event.lng]} icon={eventIcon(event)} keyboard>
            <Popup autoPanPaddingTopLeft={[insets.left + 16, insets.top + 16]} autoPanPaddingBottomRight={[insets.right + 16, insets.bottom + 16]}>
              <p className="fm-popup-kicker" style={{ color: EVENT_STYLE[event.type].color }}>{EVENT_STYLE[event.type].label}</p>
              <p className="fm-popup-title">{event.label}</p>
              <p className="fm-popup-meta">{formatTime(event.timestamp)}</p>
            </Popup>
          </Marker>
        ))}

        {placed.map((member) => (
          <Marker
            key={member.userId}
            position={[member.latitude, member.longitude]}
            icon={staffIcon(member, member.userId === selectedId)}
            zIndexOffset={member.userId === selectedId ? 1000 : 0}
            keyboard
            title={member.name}
            eventHandlers={{ click: () => onSelect(member.userId) }}
          />
        ))}
      </MapContainer>
    </div>
  );
}
