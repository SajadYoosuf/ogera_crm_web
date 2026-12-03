"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { listAttendance, type AttendanceRow, type AttendanceStatus } from "@/lib/api/attendance";
import { ApiError } from "@/lib/api/auth";
import { parseApiDate } from "@/lib/date-time";
import { isHeadRole } from "@/lib/shared/roles";

const todayIst = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  absent: "Absent",
  active: "Active",
  checked_out: "Checked out",
};

const STATUS_CLASS: Record<AttendanceStatus, string> = {
  absent: "bg-rose-50 text-rose-700",
  active: "bg-emerald-50 text-emerald-700",
  checked_out: "bg-slate-100 text-slate-700",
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

  if (isLoading || !user || !allowed) return null;

  return (
    <main className="flex min-h-full flex-col gap-4 bg-[#F3F6F4] px-4 pb-6 pt-5 text-[#1A1C21] sm:px-6 lg:px-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-[-0.01em]">Attendance</h1>
          <p className="mt-0.5 text-[12.5px] text-[#6B7080]">Field check-ins for sales executives. Click a row to see that day on the map.</p>
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-semibold text-[#6B7080]">
          Date
          <input
            type="date"
            value={date}
            onChange={(event) => { setDate(event.target.value); setLoading(true); }}
            className="h-9 rounded-[8px] border border-[#DEE1E5] bg-white px-2 text-sm text-[#1A1C21]"
          />
        </label>
      </header>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      <div className="overflow-x-auto rounded-[14px] border border-[#E5E7EA] bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[#F7F9F8] text-xs font-semibold text-[#6B7080]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Check-in</th>
              <th className="px-4 py-3">Check-out</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">Loading…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-500">No sales executives found.</td></tr>}
            {!loading && rows.map((row) => (
              <tr
                key={row.employee_id}
                onClick={() => router.push(`/dashboard/field-map?userId=${row.employee_id}&date=${date}`)}
                className="cursor-pointer border-t border-[#EFEFF2] hover:bg-[#F7FBF8]"
              >
                <td className="px-4 py-3 font-semibold">{row.name}</td>
                <td className="px-4 py-3">{formatTime(row.checkin_at)}</td>
                <td className="px-4 py-3">{formatTime(row.checkout_at)}</td>
                <td className="px-4 py-3">{formatDuration(row.duration_minutes)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLASS[row.status]}`}>{STATUS_LABEL[row.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
