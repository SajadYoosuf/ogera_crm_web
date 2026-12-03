"use client";

import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from "react-leaflet";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { getDayTimeline, listLiveStaff, type DayTimeline, type LiveStaff, type StaffState, type TimelineEvent } from "@/lib/api/staff-locations";
import { parseApiDate } from "@/lib/date-time";

const STATE_STYLE: Record<StaffState, { color: string; opacity: number; label: string }> = {
  moving: { color: "#16a34a", opacity: 1, label: "Moving" },
  idle: { color: "#d97706", opacity: 1, label: "Idle" },
  connection_lost: { color: "#9ca3af", opacity: 0.5, label: "Connection lost" },
};

const EVENT_STYLE: Record<TimelineEvent["type"], { color: string; label: string }> = {
  contact_added: { color: "#0d9488", label: "Contact added" },
  field_visit: { color: "#ea580c", label: "Field visit" },
  activity: { color: "#6b7280", label: "Activity" },
};

const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const formatTime = (value: string | null) => {
  const parsed = parseApiDate(value);
  return parsed ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(parsed) : "—";
};

const entityHref = (entityType: TimelineEvent["entity_type"]) =>
  entityType === "contact" ? "/dashboard/contacts" : "/dashboard/leads";

function FitMap({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }, [map, points]);
  return null;
}

type Props = { initialUserId?: number | null; initialDate?: string | null };

export default function StaffLiveMap({ initialUserId = null, initialDate = null }: Props) {
  const { token } = useAuth();
  const [staff, setStaff] = useState<LiveStaff[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialUserId);
  const [date, setDate] = useState(initialDate ?? todayIst);
  const [timeline, setTimeline] = useState<DayTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(initialUserId !== null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    const loadLive = () =>
      listLiveStaff(token)
        .then((data) => { setStaff(data); setError(null); })
        .catch((caught) => setError(caught instanceof ApiError ? caught.message : "Unable to load staff locations."))
        .finally(() => setLoading(false));
    loadLive();
    const timer = window.setInterval(loadLive, 20_000);
    return () => window.clearInterval(timer);
  }, [token]);

  useEffect(() => {
    if (!token || selectedId === null) return;
    let cancelled = false;
    getDayTimeline(token, selectedId, date)
      .then((data) => { if (!cancelled) { setTimeline(data); setError(null); } })
      .catch((caught) => {
        if (!cancelled) { setTimeline(null); setError(caught instanceof ApiError ? caught.message : "Unable to load the day timeline."); }
      })
      .finally(() => { if (!cancelled) setTimelineLoading(false); });
    return () => { cancelled = true; };
  }, [token, selectedId, date]);

  const selectUser = (userId: number | null) => {
    setSelectedId(userId);
    setTimeline(null);
    setTimelineLoading(userId !== null);
  };

  const changeDate = (day: string) => {
    setDate(day);
    setTimelineLoading(selectedId !== null);
  };

  const selected = staff.find((member) => member.userId === selectedId) ?? null;
  const shownTimeline = selected ? timeline : null;
  const routePoints = useMemo(
    () => (shownTimeline?.route ?? []).map((point) => [point.latitude, point.longitude] as [number, number]),
    [shownTimeline],
  );
  const mapPoints = useMemo(() => {
    if (selected && routePoints.length) return routePoints;
    return staff.flatMap((member) =>
      member.latitude !== null && member.longitude !== null ? [[member.latitude, member.longitude] as [number, number]] : [],
    );
  }, [routePoints, selected, staff]);

  const pinnedEvents = (shownTimeline?.events ?? []).filter((event) => event.lat !== null && event.lng !== null);

  return (
    <div className="flex flex-col gap-4">
      <style>{`@keyframes staff-pulse { 0%,100% { stroke-opacity: 1 } 50% { stroke-opacity: 0.25 } } .staff-moving { animation: staff-pulse 1.6s ease-in-out infinite; }`}</style>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section className="grid min-h-[620px] overflow-hidden rounded-[18px] border border-[#E5E7EA] bg-white lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="order-2 overflow-y-auto border-t border-[#EFEFF2] p-4 lg:order-1 lg:border-r lg:border-t-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14.5px] font-bold text-[#1A1C21]">Team locations</h2>
            <span className="text-[11.5px] text-[#8A8F9C]">{staff.length} staff</span>
          </div>
          {loading && <p className="p-3 text-sm text-gray-500">Loading locations…</p>}
          {!loading && staff.length === 0 && <p className="p-3 text-sm text-gray-500">No field staff have reported a location yet.</p>}
          <div className="space-y-2">
            {staff.map((member) => {
              const style = STATE_STYLE[member.state];
              const active = member.userId === selectedId;
              return (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => selectUser(member.userId)}
                  className={`flex w-full items-center gap-3 rounded-[10px] border p-3 text-left transition ${active ? "border-[#BFE5D2] bg-[#EAF4EF]" : "border-[#EFEFF2] hover:border-[#BFE5D2] hover:bg-[#F7FBF8]"}`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: style.color, opacity: style.opacity }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-[#1A1C21]">{member.name}</span>
                    <span className="block text-[11.5px] text-[#6B7080]">{style.label} · {formatTime(member.recordedAt)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 border-t border-[#EFEFF2] pt-3 text-[11.5px] text-[#6B7080]">
            {(Object.keys(STATE_STYLE) as StaffState[]).map((state) => (
              <span key={state} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATE_STYLE[state].color, opacity: STATE_STYLE[state].opacity }} />
                {STATE_STYLE[state].label}
              </span>
            ))}
          </div>

          {selected && (
            <div className="mt-5 border-t border-[#EFEFF2] pt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-bold text-[#1A1C21]">{selected.name} · day</h3>
                <input
                  type="date"
                  aria-label="Day timeline date"
                  value={date}
                  onChange={(event) => changeDate(event.target.value)}
                  className="h-8 rounded-[8px] border border-[#DEE1E5] px-2 text-xs"
                />
              </div>
              {timelineLoading && <p className="text-xs text-gray-500">Loading timeline…</p>}
              {!timelineLoading && shownTimeline && shownTimeline.events.length === 0 && (
                <p className="text-xs text-gray-500">No contacts or activity logged on this day.</p>
              )}
              <ol className="space-y-1.5">
                {(shownTimeline?.events ?? []).map((event, index) => (
                  <li key={`${event.type}-${event.entity_id}-${index}`}>
                    <Link href={entityHref(event.entity_type)} className="flex gap-2 rounded-[8px] border border-[#EFEFF2] p-2 text-xs hover:bg-[#F7FBF8]">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: EVENT_STYLE[event.type].color }} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-[#1A1C21]">{formatTime(event.timestamp)} · {EVENT_STYLE[event.type].label}</span>
                        <span className="block truncate text-[#6B7080]">{event.label}</span>
                        {event.lat === null && <span className="block text-[10.5px] text-[#9CA3AF]">No GPS match</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </aside>

        <div className="relative order-1 min-h-[430px] lg:order-2">
          <MapContainer center={[11.2588, 75.7804]} zoom={9} className="h-full min-h-[430px] w-full">
            <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <FitMap points={mapPoints} />
            {staff
              .filter((member) => member.latitude !== null && member.longitude !== null)
              .map((member) => {
                const style = STATE_STYLE[member.state];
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
                      className: member.state === "moving" ? "staff-moving" : undefined,
                    }}
                    eventHandlers={{ click: () => selectUser(member.userId) }}
                  />
                );
              })}
            {selected && routePoints.length > 1 && (
              <Polyline positions={routePoints} pathOptions={{ color: STATE_STYLE[selected.state].color, weight: 4 }} />
            )}
            {pinnedEvents.map((event, index) => (
              <CircleMarker
                key={`event-${event.type}-${event.entity_id}-${index}`}
                center={[event.lat!, event.lng!]}
                radius={7}
                pathOptions={{ color: "#ffffff", fillColor: EVENT_STYLE[event.type].color, fillOpacity: 1, weight: 2 }}
              />
            ))}
          </MapContainer>
        </div>
      </section>
    </div>
  );
}
