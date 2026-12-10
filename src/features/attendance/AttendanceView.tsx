"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listAttendance, type AttendanceRow, type AttendanceStatus } from "@/lib/api/attendance";
import { ApiError } from "@/lib/api/auth";
import { parseApiDate } from "@/lib/date-time";
import { isHeadRole } from "@/lib/shared/roles";
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Card, DateField, EmptyState, ErrorState, Skeleton, StatusPill, Table, TableWrap, Td, Th, THead, Tr, type StatusTone } from "@/components/ui";

const FULL_FIELD_DAY_MINUTES = 9 * 60;

const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const STATUS: Record<AttendanceStatus, { label: string; tone: StatusTone }> = {
  active: { label: "On field", tone: "success" },
  checked_out: { label: "Checked out", tone: "neutral" },
  absent: { label: "Absent", tone: "danger" },
};

const formatTime = (value: string | null) => {
  const parsed = parseApiDate(value);
  return parsed ? new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(parsed) : "—";
};

const formatDuration = (minutes: number | null) => {
  if (minutes === null) return "—";
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";

function AttendancePill({ status }: { status: AttendanceStatus }) {
  const style = STATUS[status];
  return <StatusPill tone={style.tone}>{style.label}</StatusPill>;
}

/**
 * Minutes on the field. The server only sends a duration after check-out, so for someone still out
 * it is the time since check-in, marked "so far".
 */
function fieldMinutes(row: { status: AttendanceStatus; checkin_at: string | null; duration_minutes: number | null }, now: number) {
  if (row.duration_minutes !== null || row.status !== "active") return { minutes: row.duration_minutes, running: false };
  const since = parseApiDate(row.checkin_at)?.getTime();
  if (since === undefined || since > now) return { minutes: null, running: false };
  return { minutes: Math.floor((now - since) / 60000), running: true };
}

/** Time on field as text plus a bar against a full 9-hour day. The text carries the meaning; the bar is decoration. */
function FieldTime({ minutes, running = false, compact = false }: { minutes: number | null; running?: boolean; compact?: boolean }) {
  const width = minutes === null ? 0 : Math.min(100, (minutes / FULL_FIELD_DAY_MINUTES) * 100);
  return (
    <div className="flex items-center gap-3">
      <span className={`${compact ? "" : "w-32"} shrink-0 font-medium tabular-nums text-navy-900`}>
        {formatDuration(minutes)}{running && <span className="font-normal text-navy-500"> so far</span>}
      </span>
      <span className={`h-1.5 ${compact ? "flex-1" : "w-24"} overflow-hidden rounded-full bg-navy-100`} aria-hidden="true">
        <span className="block h-full rounded-full bg-brand-gradient" style={{ width: `${width}%` }} />
      </span>
    </div>
  );
}

const CHEVRON = <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>;

export default function AttendanceView() {
  const { token, user, isLoading } = useAuth();
  const router = useRouter();
  const allowed = isHeadRole(user?.role);
  const [date, setDate] = useState(todayIst);
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Bumped by "Try again" to run the load once more for the same date. */
  const [attempt, setAttempt] = useState(0);
  // Ticks once a minute so "so far" times keep counting while the page is open.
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

  const summary = useMemo(() => {
    const count = (status: AttendanceStatus) => rows.filter((row) => row.status === status).length;
    return [
      { label: "Sales executives", value: rows.length, dot: "bg-navy-400" },
      { label: "On field now", value: count("active"), dot: "bg-success-600" },
      { label: "Checked out", value: count("checked_out"), dot: "bg-navy-300" },
      { label: "Absent", value: count("absent"), dot: "bg-danger-600" },
    ];
  }, [rows]);

  if (isLoading || !user || !allowed) return null;

  const openRoute = (row: AttendanceRow) => router.push(`/dashboard/field-map?userId=${row.employee_id}&date=${date}`);
  const retry = () => { setLoading(true); setAttempt((n) => n + 1); };
  const isToday = date === todayIst();

  return (
    <div className="flex min-h-full flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={PAGE_TOP_BAR_TITLE}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">Attendance</h1>
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="min-w-0 space-y-4 p-4 sm:px-7 sm:py-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <p className="text-sm text-navy-500">Who checked in, how long they were on the field, and where they went.</p>
          <DateField
            aria-label="Attendance date"
            value={date}
            max={todayIst()}
            required
            withWeekday
            onChange={(next) => { if (next) { setDate(next); setLoading(true); } }}
            wrapperClassName="w-full sm:w-52"
          />
        </div>

        <section aria-label="Attendance summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {summary.map((item) => (
            <Card key={item.label} className="sm:p-4">
              <p className="flex items-center gap-2 text-[13px] text-navy-500"><span aria-hidden="true" className={`size-2 rounded-full ${item.dot}`} />{item.label}</p>
              {loading
                ? <Skeleton className="mt-2 h-7 w-10" />
                : <p className="mt-1 text-[26px] font-semibold leading-8 tracking-[-0.02em] tabular-nums text-navy-900">{item.value}</p>}
            </Card>
          ))}
        </section>

        <Card padded={false} accent aria-label="Sales executives" className="flex min-w-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-navy-100 px-4 py-3.5 sm:px-5">
            <h2 className="text-[15px] font-semibold text-navy-900">Sales executives{isToday ? " today" : ""}</h2>
            <p className="text-[13px] text-navy-500">Select someone to see that day&apos;s route on the map.</p>
          </div>

          {error ? (
            <div className="p-4"><ErrorState title="Unable to load attendance" description={error} onRetry={retry} /></div>
          ) : !loading && rows.length === 0 ? (
            <EmptyState title="No sales executives on this list" description="Sales executives appear here once they are added to the team." />
          ) : (
            <>
              {/* Phones: one card per person, the whole card opens the route */}
              <ul className="divide-y divide-navy-100 xl:hidden" aria-busy={loading}>
                {loading
                  ? Array.from({ length: 4 }, (_, i) => <li key={i} className="space-y-2.5 px-4 py-4"><Skeleton className="h-4 w-36" /><Skeleton className="h-3.5 w-full" /></li>)
                  : rows.map((row) => (
                    <li key={row.employee_id}>
                      <button type="button" onClick={() => openRoute(row)} aria-label={`${row.name}, ${STATUS[row.status].label}. Open route`}
                        className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors active:bg-navy-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35">
                        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[13px] font-semibold text-brand-700 ring-1 ring-brand-100">{initials(row.name)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-[15px] font-medium text-navy-900">{row.name}</span>
                            <AttendancePill status={row.status} />
                          </span>
                          <span className="mt-1 block text-[13px] tabular-nums text-navy-500">In {formatTime(row.checkin_at)} · Out {formatTime(row.checkout_at)}</span>
                          <span className="mt-2 block text-[13px]"><FieldTime {...fieldMinutes(row, now)} compact /></span>
                        </span>
                        <span className="mt-2.5 text-navy-400">{CHEVRON}</span>
                      </button>
                    </li>
                  ))}
              </ul>

              {/* Tablet and up: the table */}
              <TableWrap className="hidden xl:block">
                <Table aria-busy={loading}>
                  <THead>
                    <tr>
                      <Th>Name</Th>
                      <Th>Checked in</Th>
                      <Th>Checked out</Th>
                      <Th>Time on field</Th>
                      <Th>Status</Th>
                      <Th className="w-10"><span className="sr-only">Open route</span></Th>
                    </tr>
                  </THead>
                  <tbody>
                    {loading
                      ? Array.from({ length: 4 }, (_, index) => (
                        <Tr key={`skeleton-${index}`}><Td colSpan={6}><Skeleton className="h-8" /></Td></Tr>
                      ))
                      : rows.map((row) => (
                        <Tr
                          key={row.employee_id}
                          interactive
                          tabIndex={0}
                          aria-label={`${row.name}. Open route`}
                          onClick={() => openRoute(row)}
                          onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openRoute(row); } }}
                          className="group focus-visible:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-brand-600/35"
                        >
                          <Td>
                            <div className="flex items-center gap-3">
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 ring-1 ring-brand-100" aria-hidden="true">{initials(row.name)}</span>
                              <span className="whitespace-nowrap font-medium text-navy-900">{row.name}</span>
                            </div>
                          </Td>
                          <Td className="tabular-nums">{formatTime(row.checkin_at)}</Td>
                          <Td className="tabular-nums">{formatTime(row.checkout_at)}</Td>
                          <Td><FieldTime {...fieldMinutes(row, now)} /></Td>
                          <Td><AttendancePill status={row.status} /></Td>
                          <Td className="text-navy-400 transition-colors group-hover:text-brand-700">{CHEVRON}</Td>
                        </Tr>
                      ))}
                  </tbody>
                </Table>
              </TableWrap>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
