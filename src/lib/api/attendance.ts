import { apiCall } from "./auth";

export type AttendanceStatus = "absent" | "active" | "checked_out";

export type AttendanceRow = {
  employee_id: number;
  name: string;
  status: AttendanceStatus;
  checkin_at: string | null;
  checkout_at: string | null;
  duration_minutes: number | null;
};

export const listAttendance = (token: string, date: string) =>
  apiCall<AttendanceRow[]>(token, "GET", `/attendance/list?date=${encodeURIComponent(date)}`);
