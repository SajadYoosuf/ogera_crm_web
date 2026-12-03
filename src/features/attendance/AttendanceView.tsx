"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listAttendance, type AttendanceRow, type AttendanceStatus } from "@/lib/api/attendance";
import { ApiError } from "@/lib/api/auth";
import { parseApiDate } from "@/lib/date-time";
import { isHeadRole } from "@/lib/shared/roles";

const SORA = { fontFamily: "'Sora', 'DM Sans', sans-serif" };
const FULL_FIELD_DAY_MINUTES = 9 * 60;

const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const STATUS: Record<AttendanceStatus, { label: string; pill: string; dot: string }> = {
  active: { label: "On field", pill: "bg-[#EAF8EF] text-[#17703F]", dot: "bg-[#2DB565]" },
  checked_out: { label: "Checked out", pill: "bg-[#F0F0F3] text-[#4B5060]", dot: "bg-[#9AA0AC]" },
  absent: { label: "Absent", pill: "bg-[#FDECEC] text-[#B42323]", dot: "bg-[#B42323]" },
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

function StatusPill({ status }: { status: AttendanceStatus }) {
  const style = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold ${style.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      {style.label}
    </span>
  );
}

function FieldTime({ minutes }: { minutes: number | null }) {
  const width = minutes === null ? 0 : Math.min(100, (minutes / FULL_FIELD_DAY_MINUTES) * 100);
  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 font-semibold tabular-nums text-[#1A1C21]">{formatDuration(minutes)}</span>
      <span className="h-1.5 w-24 overflow-hidden rounded-full bg-[#EFEFF2]" aria-hidden="true">
        <span className="block h-full rounded-full bg-[#0E7A4F]" style={{ width: `${width}%` }} />
      </span>
    </div>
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
  }, [token, date, allowed]);

  const summary = useMemo(() => {
    const count = (status: AttendanceStatus) => rows.filter((row) => row.status === status).length;
    return [
      { label: "Sales executives", value: rows.length },
      { label: "On field now", value: count("active") },
      { label: "Checked out", value: count("checked_out") },
      { label: "Absent", value: count("absent") },
    ];
  }, [rows]);

  if (isLoading || !user || !allowed) return null;

  const openRoute = (row: AttendanceRow) => router.push(`/dashboard/field-map?userId=${row.employee_id}&date=${date}`);

  return (
    <main className="flex min-h-full flex-col gap-5 bg-[#F3F6F4] px-4 pb-6 pt-5 text-[#1A1C21] sm:px-6 lg:px-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold leading-8 tracking-[-0.01em] text-[#0E4D3A]" style={SORA}>Attendance</h1>
          <p className="mt-0.5 text-[13px] text-[#6B7080]">Who checked in, when they were on the field, and where they were.</p>
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#4B5060]">
          Date
          <input
            type="date"
            value={date}
            max={todayIst()}
            onChange={(event) => { setDate(event.target.value); setLoading(true); }}
            className="h-9 rounded-[8px] border border-[#DEE1E5] bg-white px-2.5 text-[13.5px] font-medium text-[#1A1C21] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E7A4F]"
          />
        </label>
      </header>

      {error && <div role="alert" className="rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <section aria-label="Attendance summary" className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-[#E5E7EA] bg-[#EFEFF2] lg:grid-cols-4">
        {summary.map((item) => (
          <div key={item.label} className="bg-white px-5 py-4">
            <p className="text-[12.5px] font-medium text-[#6B7080]">{item.label}</p>
            <p className="mt-1 text-[26px] font-bold leading-8 tabular-nums text-[#0E4D3A]" style={SORA}>{loading ? "—" : item.value}</p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-[14px] border border-[#E5E7EA] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFF2] px-5 py-3.5">
          <h2 className="text-[17px] font-bold text-[#0E4D3A]" style={SORA}>Sales executives</h2>
          <p className="text-[12.5px] text-[#8A8F9C]">Select a row to see that day&apos;s route on the map</p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-[13.5px]">
            <thead className="bg-[#F7F9F8] text-[12px] font-semibold text-[#8A8F9C]">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-semibold">Name</th>
                <th scope="col" className="px-5 py-2.5 font-semibold">Checked in</th>
                <th scope="col" className="px-5 py-2.5 font-semibold">Checked out</th>
                <th scope="col" className="px-5 py-2.5 font-semibold">Time on field</th>
                <th scope="col" className="px-5 py-2.5 font-semibold">Status</th>
                <th scope="col" className="w-10 px-3 py-2.5"><span className="sr-only">Open route</span></th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 4 }, (_, index) => (
                <tr key={`skeleton-${index}`} className="border-t border-[#EFEFF2]">
                  <td colSpan={6} className="px-5 py-3.5">
                    <div className="h-8 rounded-[8px] bg-[#F3F6F4] motion-safe:animate-pulse" />
                  </td>
                </tr>
              ))}

              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-14">
                    <div className="flex flex-col items-center text-center">
                      <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[14px] bg-[#F0F0F3] text-[#9AA0AC]" aria-hidden="true">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="8" r="4" />
                          <path d="M4 21a8 8 0 0 1 16 0" />
                        </svg>
                      </span>
                      <p className="mt-4 text-[14px] font-semibold text-[#3A3E4A]">No sales executives on this list</p>
                      <p className="mt-1 max-w-[280px] text-[12.5px] text-[#8A8F9C]">Sales executives appear here once they are added to the team.</p>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && rows.map((row) => (
                <tr
                  key={row.employee_id}
                  tabIndex={0}
                  onClick={() => openRoute(row)}
                  onKeyDown={(event) => { if (event.key === "Enter") openRoute(row); }}
                  className="group cursor-pointer border-t border-[#EFEFF2] text-[#3A3E4A] transition-colors hover:bg-[#F7FBF8] focus-visible:bg-[#F7FBF8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0E7A4F]"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E4F1EA] text-[12px] font-bold text-[#0E4D3A]" aria-hidden="true">
                        {initials(row.name)}
                      </span>
                      <span className="font-semibold text-[#1A1C21]">{row.name}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3 tabular-nums">{formatTime(row.checkin_at)}</td>
                  <td className="px-5 py-3 tabular-nums">{formatTime(row.checkout_at)}</td>
                  <td className="px-5 py-3"><FieldTime minutes={row.duration_minutes} /></td>
                  <td className="px-5 py-3"><StatusPill status={row.status} /></td>
                  <td className="px-3 py-3 text-[#9AA0AC] group-hover:text-[#0E7A4F]">
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
