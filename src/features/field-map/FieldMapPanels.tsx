"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Footprints, MapPin, Phone, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { DateField, StatusPill, type StatusTone } from "@/components/ui";
import type { DayTimeline, LiveStaff } from "@/lib/api/staff-locations";
import { addressLabel, type Address } from "./geocode";
import {
  EVENT_STYLE, STATUS, STATUS_ORDER, durationOf, entityHref, formatDistance, formatDuration, initials,
  shiftDay, statusLine, statusOf, todayIst, type DayEntry, type DaySummary, type StatusKey,
} from "./fieldMapModel";
import { formatTime, MissingLocationAlert } from "./MissingLocationAlert";
import type { LatLng } from "./MapCanvas";

export const STATUS_TONE: Record<StatusKey, StatusTone> = { moving: "success", idle: "warning", connection_lost: "neutral", missing: "danger" };

function Avatar({ member, size = "md" }: { member: LiveStaff; size?: "md" | "lg" }) {
  const status = statusOf(member);
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center rounded-full bg-white font-semibold text-navy-800 ring-2 ${size === "lg" ? "size-12 text-[15px]" : "size-10 text-[13px]"}`}
      style={{ ["--tw-ring-color" as string]: STATUS[status].color, backgroundColor: STATUS[status].soft }}
    >
      {initials(member.name)}
      <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white" style={{ backgroundColor: STATUS[status].color }} />
    </span>
  );
}

// ── Team ─────────────────────────────────────────────────────────────────────

type TeamProps = {
  staff: LiveStaff[];
  loading: boolean;
  error: string | null;
  onSelect: (userId: number) => void;
  addressOf: (member: LiveStaff) => Address | undefined;
};

export function TeamPanel({ staff, loading, error, onSelect, addressOf }: TeamProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusKey | "all">("all");
  const counts = useMemo(() => {
    const result: Record<StatusKey, number> = { moving: 0, idle: 0, connection_lost: 0, missing: 0 };
    for (const member of staff) result[statusOf(member)] += 1;
    return result;
  }, [staff]);
  const missing = staff.filter((m) => m.missingSince);
  const term = query.trim().toLowerCase();
  const shown = staff
    .filter((m) => (filter === "all" || statusOf(m) === filter) && (!term || m.name.toLowerCase().includes(term)))
    // Needs attention first, then who is moving, then idle, then lost signal; by name within each.
    .sort((a, b) => {
      const order: StatusKey[] = ["missing", "moving", "idle", "connection_lost"];
      return order.indexOf(statusOf(a)) - order.indexOf(statusOf(b)) || a.name.localeCompare(b.name);
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 px-4 pb-3 pt-1 lg:pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-navy-900">Team</h2>
          <span className="text-[13px] tabular-nums text-navy-500">{staff.length} on the map</span>
        </div>

        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search staff"
            aria-label="Search staff"
            className="tap h-10 w-full rounded-control border border-navy-200 bg-white pl-9 pr-3 text-sm text-navy-800 shadow-xs outline-none placeholder:text-navy-500 hover:border-navy-300 focus:border-brand-600 focus:ring-[3px] focus:ring-brand-600/20"
          />
        </div>

        {/* The status filters double as the map's legend: each chip carries its marker colour. */}
        <div role="radiogroup" aria-label="Show staff by status" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          {(["all", ...STATUS_ORDER] as const).map((key) => {
            const active = filter === key;
            const count = key === "all" ? staff.length : counts[key];
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(key)}
                className={`tap inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${
                  active ? "border-navy-800 bg-navy-800 text-white" : "border-navy-200 bg-white text-navy-600 hover:border-navy-300 hover:text-navy-900"
                }`}
              >
                {key !== "all" && <span aria-hidden="true" className="size-2 rounded-full ring-1 ring-white/70" style={{ backgroundColor: STATUS[key].color }} />}
                {key === "all" ? "All" : STATUS[key].short}
                <span className={`tabular-nums ${active ? "text-white/70" : "text-navy-400"}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {error && <p role="alert" className="mx-2 mb-2 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-[13px] text-danger-700">{error}</p>}
        {missing.length > 0 && filter === "all" && !term && (
          <div className="mx-2 mb-2"><MissingLocationAlert staff={missing} onSelect={onSelect} /></div>
        )}

        {loading && staff.length === 0 && (
          <ul aria-label="Loading staff" aria-busy="true" className="space-y-1 px-2">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="size-10 animate-pulse rounded-full bg-navy-100 motion-reduce:animate-none" />
                <span className="flex-1 space-y-2"><span className="block h-3.5 w-32 animate-pulse rounded bg-navy-100 motion-reduce:animate-none" /><span className="block h-3 w-44 animate-pulse rounded bg-navy-100 motion-reduce:animate-none" /></span>
              </li>
            ))}
          </ul>
        )}
        {!loading && staff.length === 0 && !error && (
          <div className="mx-2 rounded-card border border-dashed border-navy-200 px-4 py-8 text-center">
            <MapPin aria-hidden="true" className="mx-auto size-6 text-navy-400" />
            <p className="mt-2 text-sm font-medium text-navy-800">No one on the map yet</p>
            <p className="mt-1 text-[13px] text-navy-500">Field staff appear here once they check in on the mobile app.</p>
          </div>
        )}
        {staff.length > 0 && shown.length === 0 && (
          <p className="px-4 py-6 text-center text-[13px] text-navy-500">No staff match {term ? `“${query.trim()}”` : "this filter"}.</p>
        )}

        <ul className="space-y-0.5" aria-label="Field staff">
          {shown.map((member) => {
            const address = member.latitude !== null ? addressLabel(addressOf(member)) : "No position yet";
            return (
              <li key={member.userId}>
                <button
                  type="button"
                  onClick={() => onSelect(member.userId)}
                  className="tap group flex w-full items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
                >
                  <Avatar member={member} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy-900">{member.name}</span>
                    <span className={`block truncate text-[12.5px] ${member.missingSince ? "font-medium text-danger-700" : "text-navy-600"}`}>{statusLine(member)}</span>
                    <span className="block truncate text-[12px] text-navy-500">{address}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-navy-300 transition-colors group-hover:text-navy-500" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ── One person's day ─────────────────────────────────────────────────────────

type DayProps = {
  member: LiveStaff | null;
  name: string;
  date: string;
  onDate: (date: string) => void;
  onBack: () => void;
  timeline: DayTimeline | null;
  loading: boolean;
  error: string | null;
  entries: DayEntry[];
  summary: DaySummary | null;
  memberAddress: Address | undefined;
  routeAddress: (lat: number, lng: number) => Address | undefined;
  onFocus: (point: LatLng) => void;
};

export function DayPanel({ member, name, date, onDate, onBack, timeline, loading, error, entries, summary, memberAddress, routeAddress, onFocus }: DayProps) {
  const today = todayIst();
  const status = member ? statusOf(member) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-navy-100 px-4 pb-3 pt-1 lg:pt-3">
        <button type="button" onClick={onBack} className="tap -ml-2 inline-flex h-8 items-center gap-1 rounded-control px-2 text-[13px] font-medium text-navy-600 hover:bg-navy-50 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
          <ChevronLeft aria-hidden="true" className="size-4" /> All staff
        </button>

        <div className="flex items-center gap-3">
          {member ? <Avatar member={member} size="lg" /> : <span className="grid size-12 place-items-center rounded-full bg-navy-100 text-[15px] font-semibold text-navy-600">{initials(name)}</span>}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-navy-900">{name}</h2>
            {member && status && (
              <div className="mt-0.5 flex min-w-0 items-center gap-2">
                <StatusPill tone={STATUS_TONE[status]} size="sm">{STATUS[status].short}</StatusPill>
                <span className="truncate text-[12.5px] text-navy-500">{member.missingSince ? `since ${formatTime(member.missingSince)}` : `updated ${formatTime(member.recordedAt)}`}</span>
              </div>
            )}
          </div>
          {member?.phone && (
            <a href={`tel:${member.phone}`} aria-label={`Call ${name}`} title={`Call ${name}`} className="tap-square grid size-10 shrink-0 place-items-center rounded-full border border-navy-200 bg-white text-brand-700 shadow-xs hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
              <Phone aria-hidden="true" className="size-4" />
            </a>
          )}
        </div>
        {member && member.latitude !== null && date === today && (
          <p className="flex items-start gap-1.5 text-[12.5px] text-navy-600">
            <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-navy-400" />
            <span className="min-w-0">{addressLabel(memberAddress)}</span>
          </p>
        )}

        <div className="flex items-center gap-1.5">
          <button type="button" aria-label="Previous day" onClick={() => onDate(shiftDay(date, -1))} className="tap-square grid size-9 shrink-0 place-items-center rounded-control border border-navy-200 bg-white text-navy-600 shadow-xs hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
          <DateField aria-label="Day" value={date} max={today} required withWeekday onChange={(next) => next && onDate(next)} wrapperClassName="min-w-0 flex-1" />
          <button type="button" aria-label="Next day" disabled={date >= today} onClick={() => onDate(shiftDay(date, 1))} className="tap-square grid size-9 shrink-0 place-items-center rounded-control border border-navy-200 bg-white text-navy-600 shadow-xs hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-40 disabled:hover:bg-white">
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
          {date !== today && (
            <button type="button" onClick={() => onDate(today)} className="tap h-9 shrink-0 rounded-control px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">Today</button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-3">
        {error && <p role="alert" className="mb-3 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-[13px] text-danger-700">{error}</p>}

        {loading && !timeline && (
          <div aria-busy="true" aria-label="Loading the day" className="space-y-3">
            <div className="grid grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-control bg-navy-100 motion-reduce:animate-none" />)}</div>
            {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-control bg-navy-100/70 motion-reduce:animate-none" />)}
          </div>
        )}

        {summary && (
          <dl className="mb-4 grid grid-cols-2 gap-2">
            {[
              { label: "Distance", value: summary.distance > 0 ? formatDistance(summary.distance) : "—" },
              { label: "Visits logged", value: String(summary.visits) },
              { label: "First seen", value: summary.firstSeen ? formatTime(summary.firstSeen) : "—" },
              { label: "Last seen", value: summary.lastSeen ? formatTime(summary.lastSeen) : "—" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-control border border-navy-100 bg-navy-50/60 px-3 py-2">
                <dt className="text-[12px] text-navy-500">{stat.label}</dt>
                <dd className="text-[15px] font-semibold tabular-nums text-navy-900">{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {timeline && entries.length === 0 && (
          <div className="rounded-card border border-dashed border-navy-200 px-4 py-8 text-center">
            <Footprints aria-hidden="true" className="mx-auto size-6 text-navy-400" />
            <p className="mt-2 text-sm font-medium text-navy-800">Nothing recorded on this day</p>
            <p className="mt-1 text-[13px] text-navy-500">No locations or visits were logged. Try another day.</p>
          </div>
        )}

        {entries.length > 0 && (
          <ol aria-label="The day, in order" className="relative space-y-1 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-navy-200">
            {entries.map((entry) => <DayRow key={entry.id} entry={entry} routeAddress={routeAddress} onFocus={onFocus} />)}
          </ol>
        )}
      </div>
    </div>
  );
}

function DayRow({ entry, routeAddress, onFocus }: { entry: DayEntry; routeAddress: DayProps["routeAddress"]; onFocus: (point: LatLng) => void }) {
  if (entry.kind === "event") {
    const { event } = entry;
    const style = EVENT_STYLE[event.type];
    const point: LatLng | null = event.lat !== null && event.lng !== null ? [event.lat, event.lng] : null;
    return (
      <li className="relative flex gap-3 rounded-control py-2 pl-0 pr-1">
        <span aria-hidden="true" className="relative z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: style.color }}>
          <span className="size-2 rounded-full bg-white" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium" style={{ color: style.color }}>{formatTime(event.timestamp)} · {style.label}</p>
          <p className="truncate text-sm font-medium text-navy-900">{event.label}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            {point ? (
              <button type="button" onClick={() => onFocus(point)} className="tap inline-flex min-h-7 items-center gap-1 font-medium text-brand-700 hover:underline">
                <MapPin aria-hidden="true" className="size-3.5" /> Show on map
              </button>
            ) : (
              <span className="text-navy-500">No GPS match</span>
            )}
            <Link href={entityHref(event.entity_type)} className="tap inline-flex min-h-7 items-center font-medium text-navy-600 hover:text-navy-900 hover:underline">
              Open {event.entity_type === "contact" ? "contacts" : "leads"}
            </Link>
          </div>
        </div>
      </li>
    );
  }

  const isStop = entry.kind === "stop";
  const same = entry.start.recordedAt === entry.end.recordedAt;
  const where = isStop ? routeAddress(entry.start.latitude, entry.start.longitude) : routeAddress(entry.end.latitude, entry.end.longitude);
  const color = isStop ? STATUS.idle.color : STATUS.moving.color;
  const time = same ? formatTime(entry.start.recordedAt) : `${formatTime(entry.start.recordedAt)} – ${formatTime(entry.end.recordedAt)}`;
  const length = durationOf(entry);
  const detail = isStop
    ? length >= 60_000 ? formatDuration(length) : "Brief"
    : [entry.distance > 30 ? formatDistance(entry.distance) : null, length >= 60_000 ? formatDuration(length) : null].filter(Boolean).join(" · ") || "Moving";
  const point: LatLng = isStop ? [entry.start.latitude, entry.start.longitude] : [entry.end.latitude, entry.end.longitude];

  return (
    <li>
      <button type="button" onClick={() => onFocus(point)} className="tap group relative flex w-full gap-3 rounded-control py-2 pr-1 text-left transition-colors hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
        <span aria-hidden="true" className="relative z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 bg-white" style={{ borderColor: color }}>
          {isStop ? <MapPin className="size-3.5" style={{ color }} /> : <Footprints className="size-3.5" style={{ color }} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12px] tabular-nums text-navy-500">{time}</span>
          <span className="block text-sm font-medium text-navy-900">{isStop ? "Stop" : "On the move"} <span className="font-normal text-navy-500">· {detail}</span></span>
          <span className="block truncate text-[12.5px] text-navy-600">{!isStop && where?.text ? "To " : ""}{addressLabel(where)}</span>
        </span>
      </button>
    </li>
  );
}

