"use client";

/**
 * /dashboard/attendance — the team's day on one time axis: who started late, who is still out, who never
 * checked in. Each row opens that person's route on the field map.
 */

import { ChevronLeft, ChevronRight, LogOut, MapPinned, UserX, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, DateField, EmptyState, ErrorState, SUMMARY_GRID, Skeleton, SummarySkeleton, SummaryTile, SummaryTileButton, cn, initialsOf } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { listAttendance, type AttendanceRow, type AttendanceStatus } from "@/lib/api/attendance";
import { ApiError } from "@/lib/api/auth";
import { isHeadRole } from "@/lib/shared/roles";
import { axisFor, byStart, clock, duration, hourLabel, percent, toDay, type Axis, type Day } from "./timeline";

const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Name column, then the axis: the header, the grid lines and every row share these widths. */
const COLUMNS = "md:grid md:grid-cols-[15rem_minmax(0,1fr)_7rem] md:items-center md:gap-4";

/** One line saying what happened, used beside the bar and read out for the row. */
function summaryOf(day: Day) {
  if (day.start === null) return "No check-in";
  if (day.running) return `In ${clock(day.row.checkin_at)}, still out`;
  if (day.unfinished) return `In ${clock(day.row.checkin_at)}, no check-out`;
  return `${clock(day.row.checkin_at)} to ${clock(day.row.checkout_at)}`;
}

function Bar({ day, axis }: { day: Day; axis: Axis }) {
  if (day.start === null) return <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-navy-200" />;
  const left = percent(day.start, axis);
  // A day with no end is drawn as a short fading stub: it began, and nothing says when it stopped.
  const width = day.end === null ? Math.min(8, 100 - left) : Math.max(0.8, percent(day.end, axis) - left);
  return (
    <span style={{ left: `${left}%`, width: `${width}%` }}
      className={cn("absolute top-1/2 h-3 -translate-y-1/2 rounded-full",
        day.running ? "bg-brand-600" : day.unfinished ? "bg-gradient-to-r from-warning-600 to-transparent" : "bg-brand-300")}>
      {day.running && <span className="absolute -right-1 top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600" />}
    </span>
  );
}

function Row({ day, axis, date, now }: { day: Day; axis: Axis; date: string; now: number | null }) {
  const { row } = day;
  const worked = day.start !== null && day.end !== null ? day.end - day.start : null;
  const note = day.start === null ? "Absent" : worked !== null ? duration(worked) : "Unknown";
  return (
    <li>
      <Link href={`/dashboard/field-map?userId=${row.employee_id}&date=${date}`} aria-label={`${row.name}. ${summaryOf(day)}. Open route`}
        className={cn("block px-4 py-3 transition-colors hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35 sm:px-5", COLUMNS)}>
        <span className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", day.start === null ? "bg-navy-100 text-navy-500" : "bg-brand-50 text-brand-700 ring-1 ring-brand-100")}>{initialsOf(row.name)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-navy-900">{row.name}</span>
            <span className={cn("block truncate text-[13px] tabular-nums", day.unfinished ? "text-warning-600" : "text-navy-500")}>{summaryOf(day)}</span>
          </span>
          <span className={cn("shrink-0 text-[13px] font-medium md:hidden", day.start === null ? "text-danger-600" : "text-navy-700")}>{note}{day.running && " so far"}</span>
        </span>
        <span aria-hidden="true" className="relative mt-2 block h-5 md:mt-0 md:h-9">
          {axis.ticks.map((t) => <span key={t} className="absolute inset-y-0 w-px bg-navy-100" style={{ left: `${percent(t, axis)}%` }} />)}
          {now !== null && <span className="absolute inset-y-0 w-px bg-danger-600/50" style={{ left: `${percent(now, axis)}%` }} />}
          <Bar day={day} axis={axis} />
        </span>
        <span className={cn("hidden text-right text-[13px] font-medium tabular-nums md:block", day.start === null ? "text-danger-600" : "text-navy-800")}>
          {note}{day.running && <span className="block text-xs font-normal text-navy-500">so far</span>}
        </span>
      </Link>
    </li>
  );
}

export default function AttendanceView() {
  const { token, user, isLoading } = useAuth();
  const router = useRouter();
  const allowed = isHeadRole(user?.role);
  const [date, setDate] = useState(todayIst);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [only, setOnly] = useState<AttendanceStatus | null>(null);
  /** Bumped by "Try again" to run the load once more for the same date. */
  const [attempt, setAttempt] = useState(0);
  // Ticks once a minute so a running day keeps growing while the page is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!isLoading && user && !allowed) router.replace("/dashboard");
  }, [allowed, isLoading, router, user]);

  useEffect(() => {
    if (!token || !allowed) return;
    let cancelled = false;
    listAttendance(token, date)
      .then((data) => { if (!cancelled) { setRows(data); setError(null); } })
      .catch((caught) => {
        if (!cancelled) { setRows([]); setError(caught instanceof ApiError ? caught.message : "Unable to load attendance."); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, date, allowed, attempt]);

  if (isLoading || !user || !allowed) return null;

  const today = todayIst();
  const isToday = date === today;
  const days = rows.map((row) => toDay(row, date, today, now)).sort(byStart);
  const axis = axisFor(days);
  const count = (status: AttendanceStatus) => rows.filter((row) => row.status === status).length;
  const shown = only ? days.filter((d) => d.row.status === only) : days;
  const minuteNow = Math.round((now - new Date(`${date}T00:00:00`).getTime()) / 60000);
  const nowLine = isToday && minuteNow >= axis.from && minuteNow <= axis.to ? minuteNow : null;

  const go = (next: string) => { if (next !== date) { setDate(next); setLoading(true); } };
  const retry = () => { setLoading(true); setAttempt((n) => n + 1); };

  const tile = (status: AttendanceStatus, label: string, icon: typeof Users, hint: string, tone: "dark" | "default" | "warning" = "default") => (
    <SummaryTileButton active={only === status} label={`${label}: ${count(status)}. Show only these.`} onClick={() => setOnly(only === status ? null : status)}>
      <SummaryTile icon={icon} tone={tone} label={label} value={count(status).toLocaleString("en-IN")} hint={hint} valueClassName={tone === "warning" ? "text-warning-600" : undefined} />
    </SummaryTileButton>
  );

  return (
    <div className="flex min-h-full shrink-0 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Attendance</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}><NavbarUserSection /></div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-navy-500">The field team&apos;s day, earliest start first.</p>
          <div className="flex items-center gap-2">
            <Button aria-label="Previous day" className="!px-3" onClick={() => go(shift(date, -1))}><ChevronLeft className="size-4" aria-hidden="true" /></Button>
            <DateField aria-label="Attendance date" value={date} max={today} required withWeekday onChange={(next) => { if (next) go(next); }} wrapperClassName="min-w-0 flex-1 sm:w-52 sm:flex-none" />
            <Button aria-label="Next day" className="!px-3" disabled={isToday} onClick={() => go(shift(date, 1))}><ChevronRight className="size-4" aria-hidden="true" /></Button>
            {!isToday && <Button variant="ghost" onClick={() => go(today)}>Today</Button>}
          </div>
        </div>

        {loading ? <SummarySkeleton /> : (
          <section aria-label="Attendance summary" className={SUMMARY_GRID}>
            {tile("active", isToday ? "On field now" : "No check-out", MapPinned, isToday ? "Checked in, not out yet" : "Day left open", "dark")}
            {tile("checked_out", "Checked out", LogOut, "Day finished")}
            {tile("absent", "Absent", UserX, count("absent") > 0 ? "No check-in this day" : "Everyone checked in", count("absent") > 0 ? "warning" : "default")}
            <SummaryTile icon={Users} label="Sales executives" value={rows.length.toLocaleString("en-IN")} hint="On the team" />
          </section>
        )}

        <Card padded={false} accent aria-label="Team timeline" className="flex min-w-0 flex-col">
          <div className={cn("border-b border-navy-100 px-4 py-3 sm:px-5", COLUMNS)}>
            <h2 className="text-[15px] font-semibold text-navy-900">
              {only ? `${shown.length} shown` : "Everyone"}
              {only && <button type="button" onClick={() => setOnly(null)} className="tap ml-3 rounded text-[13px] font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35">Show everyone</button>}
            </h2>
            <div aria-hidden="true" className="relative hidden h-4 md:block">
              {axis.ticks.map((t, i) => (
                <span key={t} className={cn("absolute top-0 whitespace-nowrap text-xs tabular-nums text-navy-500", i > 0 && (i === axis.ticks.length - 1 && t === axis.to ? "-translate-x-full" : "-translate-x-1/2"))} style={{ left: `${percent(t, axis)}%` }}>{hourLabel(t)}</span>
              ))}
            </div>
            <span className="hidden text-right text-xs font-medium text-navy-500 md:block">On field</span>
          </div>

          {error ? (
            <div className="p-4"><ErrorState title="Unable to load attendance" description={error} onRetry={retry} /></div>
          ) : loading ? (
            <div aria-busy="true" aria-label="Loading attendance" className="divide-y divide-navy-100">
              {Array.from({ length: 5 }, (_, i) => <div key={i} className="px-5 py-4"><Skeleton className="h-6" /></div>)}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState title="No sales executives on this list" description="Sales executives appear here once they are added to the team." />
          ) : shown.length === 0 ? (
            <EmptyState title="Nobody in this group" description="Choose another figure above, or show everyone." action={<Button onClick={() => setOnly(null)}>Show everyone</Button>} />
          ) : (
            <ul className="divide-y divide-navy-100">
              {shown.map((day) => <Row key={day.row.employee_id} day={day} axis={axis} date={date} now={nowLine} />)}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
