"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Footprints, MapPin, Phone, Search } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { DateField, StatusPill, type StatusTone } from "@/components/ui";
import type { DayTimeline } from "@/lib/api/staff-locations";
import { addressLabel, type Address } from "./geocode";
import {
  EVENT_STYLE, STATUS, TEAM_ORDER, TEAM_STATUS, durationOf, endOfEntry, entityHref, formatDistance, formatDuration,
  initials, shiftDay, startOfEntry, statusLine, stopNumbers, todayIst,
  type DayEntry, type DaySummary, type TeamKey, type TeamRow,
} from "./fieldMapModel";
import { formatTime, MissingLocationAlert } from "./MissingLocationAlert";
import type { LatLng } from "./MapCanvas";

export const STATUS_TONE: Record<TeamKey, StatusTone> = {
  moving: "success", idle: "warning", connection_lost: "neutral", missing: "danger", in: "success", done: "neutral", absent: "neutral",
};

function Avatar({ name, status, size = "md" }: { name: string; status: TeamKey; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={`relative grid shrink-0 place-items-center rounded-full font-semibold text-navy-800 ring-2 ${size === "lg" ? "size-12 text-[15px]" : "size-10 text-[13px]"}`}
      style={{ ["--tw-ring-color" as string]: TEAM_STATUS[status].color, backgroundColor: TEAM_STATUS[status].soft }}
    >
      {initials(name)}
      <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white" style={{ backgroundColor: TEAM_STATUS[status].color }} />
    </span>
  );
}

const stepper = "tap-square grid size-9 shrink-0 place-items-center rounded-control border border-navy-200 bg-white text-navy-600 shadow-xs hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-40 disabled:hover:bg-white";

/** The one date control, used by the team list and by a person's day. */
function DayPicker({ date, onDate }: { date: string; onDate: (date: string) => void }) {
  const today = todayIst();
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label="Previous day" onClick={() => onDate(shiftDay(date, -1))} className={stepper}>
        <ChevronLeft aria-hidden="true" className="size-4" />
      </button>
      <DateField aria-label="Day" value={date} max={today} required withWeekday onChange={(next) => next && onDate(next)} wrapperClassName="min-w-0 flex-1" />
      <button type="button" aria-label="Next day" disabled={date >= today} onClick={() => onDate(shiftDay(date, 1))} className={stepper}>
        <ChevronRight aria-hidden="true" className="size-4" />
      </button>
      {date !== today && (
        <button type="button" onClick={() => onDate(today)} className="tap h-9 shrink-0 rounded-control px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">Today</button>
      )}
    </div>
  );
}

// ── Team ─────────────────────────────────────────────────────────────────────

type TeamProps = {
  rows: TeamRow[];
  date: string;
  onDate: (date: string) => void;
  loading: boolean;
  error: string | null;
  onSelect: (userId: number) => void;
  addressOf: (row: TeamRow) => Address | undefined;
};

/** What happened, in one line: the live status today, otherwise the check-in and check-out times. */
function rowLine(row: TeamRow) {
  if (row.member && row.key !== "done") return statusLine(row.member);
  const record = row.attendance;
  if (!record?.checkin_at) return "Not checked in";
  if (record.checkout_at) return `${formatTime(record.checkin_at)} to ${formatTime(record.checkout_at)}`;
  return `In ${formatTime(record.checkin_at)}, no check-out`;
}

export function TeamPanel({ rows, date, onDate, loading, error, onSelect, addressOf }: TeamProps) {
  const [query, setQuery] = useState("");
  const [picked, setFilter] = useState<TeamKey | "all">("all");
  const counts = new Map<TeamKey, number>();
  for (const row of rows) counts.set(row.key, (counts.get(row.key) ?? 0) + 1);
  // A filter that no longer matches anyone (another day was chosen) falls back to everyone.
  const filter = picked !== "all" && !counts.has(picked) ? "all" : picked;
  const missing = rows.flatMap((r) => (r.member?.missingSince ? [r.member] : []));
  const term = query.trim().toLowerCase();
  const shown = rows.filter((r) => (filter === "all" || r.key === filter) && (!term || r.name.toLowerCase().includes(term)));
  const cameIn = rows.filter((r) => r.key !== "absent").length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 px-4 pb-3 pt-1 lg:pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-navy-900">Team</h2>
          {rows.length > 0 && <span className="text-[13px] tabular-nums text-navy-500">{cameIn} of {rows.length} checked in</span>}
        </div>

        <DayPicker date={date} onDate={onDate} />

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

        {/* The status filters double as the map's legend: each chip carries its marker colour. Only groups with people show. */}
        <div role="radiogroup" aria-label="Show staff by status" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
          {(["all", ...TEAM_ORDER.filter((key) => counts.has(key))] as const).map((key) => {
            const active = filter === key;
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
                {key !== "all" && <span aria-hidden="true" className="size-2 rounded-full ring-1 ring-white/70" style={{ backgroundColor: TEAM_STATUS[key].color }} />}
                {key === "all" ? "All" : TEAM_STATUS[key].short}
                <span className={`tabular-nums ${active ? "text-white/70" : "text-navy-400"}`}>{key === "all" ? rows.length : counts.get(key)}</span>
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

        {loading && rows.length === 0 && (
          <ul aria-label="Loading staff" aria-busy="true" className="space-y-1 px-2">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <span className="size-10 animate-pulse rounded-full bg-navy-100 motion-reduce:animate-none" />
                <span className="flex-1 space-y-2"><span className="block h-3.5 w-32 animate-pulse rounded bg-navy-100 motion-reduce:animate-none" /><span className="block h-3 w-44 animate-pulse rounded bg-navy-100 motion-reduce:animate-none" /></span>
              </li>
            ))}
          </ul>
        )}
        {!loading && rows.length === 0 && !error && (
          <div className="mx-2 rounded-card border border-dashed border-navy-200 px-4 py-8 text-center">
            <MapPin aria-hidden="true" className="mx-auto size-6 text-navy-400" />
            <p className="mt-2 text-sm font-medium text-navy-800">No field staff yet</p>
            <p className="mt-1 text-[13px] text-navy-500">Sales executives appear here once they are added to the team.</p>
          </div>
        )}
        {rows.length > 0 && shown.length === 0 && (
          <p className="px-4 py-6 text-center text-[13px] text-navy-500">No staff match {term ? `“${query.trim()}”` : "this filter"}.</p>
        )}

        <ul className="space-y-0.5" aria-label="Field staff">
          {shown.map((row) => (
            <li key={row.userId}>
              <button
                type="button"
                onClick={() => onSelect(row.userId)}
                className="tap group flex w-full items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors hover:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35"
              >
                <Avatar name={row.name} status={row.key} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-navy-900">{row.name}</span>
                  <span className={`block truncate text-[12.5px] ${row.key === "missing" ? "font-medium text-danger-700" : "text-navy-600"}`}>{rowLine(row)}</span>
                  {row.member && row.member.latitude !== null && <span className="block truncate text-[12px] text-navy-500">{addressLabel(addressOf(row))}</span>}
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-navy-300 transition-colors group-hover:text-navy-500" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── One person's day ─────────────────────────────────────────────────────────

type DayProps = {
  row: TeamRow | null;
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
  activeId: string | null;
  onFocus: (id: string, point: LatLng) => void;
};

const entryPoint = (entry: DayEntry): LatLng | null => {
  if (entry.kind === "event") return entry.event.lat !== null && entry.event.lng !== null ? [entry.event.lat, entry.event.lng] : null;
  const at = entry.kind === "stop" ? entry.start : entry.end;
  return [at.latitude, at.longitude];
};

const entryTitle = (entry: DayEntry) =>
  entry.kind === "event" ? EVENT_STYLE[entry.event.type].label : entry.kind === "stop" ? "Stop" : "On the move";

/** The whole day on one line: when they stood still, when they travelled, and what they logged. Gaps are gaps. */
function DayStrip({ entries, activeId, onFocus }: { entries: DayEntry[]; activeId: string | null; onFocus: DayProps["onFocus"] }) {
  const from = Math.min(...entries.map(startOfEntry));
  const to = Math.max(...entries.map(endOfEntry));
  const span = Math.max(to - from, 60_000);
  const at = (ms: number) => formatTime(new Date(ms).toISOString());
  const pickNearest = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const time = from + ((event.clientX - box.left) / box.width) * span;
    // Distance to the entry's stretch of time, so a long stop is chosen anywhere inside it.
    const away = (e: DayEntry) => Math.max(startOfEntry(e) - time, time - endOfEntry(e), 0);
    const nearest = entries.filter(entryPoint).sort((a, b) => away(a) - away(b))[0];
    if (nearest) onFocus(nearest.id, entryPoint(nearest)!);
  };
  return (
    <div>
      {/* A picture of the day. One tap anywhere picks the nearest entry; the list below is the keyboard and screen reader way in. */}
      <div aria-hidden="true" onClick={pickNearest} className="relative h-8 cursor-pointer overflow-hidden rounded-control bg-navy-100">
        {entries.map((entry) => {
          const left = Math.min(98.5, ((startOfEntry(entry) - from) / span) * 100);
          const width = Math.max(1.5, ((endOfEntry(entry) - startOfEntry(entry)) / span) * 100);
          const color = entry.kind === "event" ? EVENT_STYLE[entry.event.type].color : entry.kind === "stop" ? STATUS.idle.color : STATUS.moving.color;
          return (
            <span
              key={entry.id}
              title={`${entryTitle(entry)} · ${at(startOfEntry(entry))}`}
              className={`absolute ${entry.kind === "event" ? "top-0 z-[1] h-full border-x border-white" : entry.kind === "stop" ? "inset-y-0" : "top-3 h-2 rounded-full"} ${activeId === entry.id ? "outline-2 -outline-offset-2 outline-navy-900" : ""}`}
              style={{ left: `${left}%`, width: entry.kind === "event" ? "5px" : `${width}%`, backgroundColor: color }}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11.5px] tabular-nums text-navy-500">
        <span>{at(from)}</span>
        <span>{at(to)}</span>
      </div>
      {/* What the colours mean, listing only what this day has. */}
      <ul aria-label="Key" className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-navy-600">
        {[...new Map(entries.map((entry) => (entry.kind === "event"
          ? [EVENT_STYLE[entry.event.type].label, { color: EVENT_STYLE[entry.event.type].color, shape: "h-3 w-1" }]
          : entry.kind === "stop"
            ? ["Stop", { color: STATUS.idle.color, shape: "size-2.5 rounded-[3px]" }]
            : ["Travel", { color: STATUS.moving.color, shape: "h-1.5 w-3.5 rounded-full" }]) as [string, { color: string; shape: string }]))].map(([label, mark]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={mark.shape} style={{ backgroundColor: mark.color }} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DayPanel({ row, date, onDate, onBack, timeline, loading, error, entries, summary, memberAddress, routeAddress, activeId, onFocus }: DayProps) {
  const today = todayIst();
  const member = row?.member ?? null;
  const name = row?.name ?? "Staff member";
  const record = row?.attendance ?? null;
  const numbers = stopNumbers(entries);
  const list = useRef<HTMLDivElement>(null);
  // Choosing a stop on the map or the strip brings its line into view.
  useEffect(() => {
    if (activeId) list.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-navy-100 px-4 pb-3 pt-1 lg:pt-3">
        <button type="button" onClick={onBack} className="tap -ml-2 inline-flex h-8 items-center gap-1 rounded-control px-2 text-[13px] font-medium text-navy-600 hover:bg-navy-50 hover:text-navy-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">
          <ChevronLeft aria-hidden="true" className="size-4" /> All staff
        </button>

        <div className="flex items-center gap-3">
          <Avatar name={name} status={row?.key ?? "absent"} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold text-navy-900">{name}</h2>
            {row && (
              <div className="mt-0.5 flex min-w-0 items-center gap-2">
                <StatusPill tone={STATUS_TONE[row.key]} size="sm">{TEAM_STATUS[row.key].short}</StatusPill>
                {record?.checkin_at && (
                  <span className="truncate text-[12.5px] tabular-nums text-navy-500">
                    In {formatTime(record.checkin_at)}{record.checkout_at ? `, out ${formatTime(record.checkout_at)}` : ""}
                  </span>
                )}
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

        <DayPicker date={date} onDate={onDate} />
        {entries.length > 0 && <DayStrip entries={entries} activeId={activeId} onFocus={onFocus} />}
        {summary && (
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            {[
              { label: "Distance", value: summary.distance > 0 ? formatDistance(summary.distance) : "—" },
              { label: "Stops", value: String(numbers.size) },
              { label: "Logged", value: String(summary.visits) },
            ].map((stat) => (
              <div key={stat.label} className="flex items-baseline gap-1.5">
                <dt className="text-navy-500">{stat.label}</dt>
                <dd className="font-semibold tabular-nums text-navy-900">{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-3">
        {error && <p role="alert" className="mb-3 rounded-control border border-danger-200 bg-danger-50 px-3 py-2.5 text-[13px] text-danger-700">{error}</p>}

        {loading && !timeline && (
          <div aria-busy="true" aria-label="Loading the day" className="space-y-3">
            {[0, 1, 2, 3].map((i) => <div key={i} className="h-12 animate-pulse rounded-control bg-navy-100/70 motion-reduce:animate-none" />)}
          </div>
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
            {entries.map((entry) => <DayRow key={entry.id} entry={entry} number={numbers.get(entry.id)} active={entry.id === activeId} routeAddress={routeAddress} onFocus={onFocus} />)}
          </ol>
        )}
      </div>
    </div>
  );
}

function DayRow({ entry, number, active, routeAddress, onFocus }: { entry: DayEntry; number: number | undefined; active: boolean; routeAddress: DayProps["routeAddress"]; onFocus: DayProps["onFocus"] }) {
  if (entry.kind === "event") {
    const { event } = entry;
    const style = EVENT_STYLE[event.type];
    const point: LatLng | null = event.lat !== null && event.lng !== null ? [event.lat, event.lng] : null;
    return (
      <li aria-current={active || undefined} className={`relative flex gap-3 rounded-control py-2 pl-0 pr-1 ${active ? "bg-brand-50" : ""}`}>
        <span aria-hidden="true" className="relative z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: style.color }}>
          <span className="size-2 rounded-full bg-white" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium" style={{ color: style.color }}>{formatTime(event.timestamp)} · {style.label}</p>
          <p className="truncate text-sm font-medium text-navy-900">{event.label}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            {point ? (
              <button type="button" onClick={() => onFocus(entry.id, point)} className="tap inline-flex min-h-7 items-center gap-1 font-medium text-brand-700 hover:underline">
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
      <button type="button" aria-current={active || undefined} onClick={() => onFocus(entry.id, point)} className={`tap group relative flex w-full gap-3 rounded-control py-2 pr-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 ${active ? "bg-brand-50" : "hover:bg-navy-50"}`}>
        <span aria-hidden="true" className="relative z-10 mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 bg-white" style={{ borderColor: color }}>
          {isStop ? <span className="text-[12px] font-semibold tabular-nums" style={{ color }}>{number}</span> : <Footprints className="size-3.5" style={{ color }} />}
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

