// @vitest-environment jsdom
/**
 * Attendance: the team's day on a time axis.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AttendanceView from "@/features/attendance/AttendanceView";
import { axisFor, toDay } from "@/features/attendance/timeline";
import { listAttendance, type AttendanceRow } from "@/lib/api/attendance";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ token: "tok", user: { id: 1, role: "admin" }, isLoading: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/components/NavbarUserSection", () => ({ default: () => null }));
vi.mock("@/lib/api/attendance", () => ({ listAttendance: vi.fn() }));

const ROWS: AttendanceRow[] = [
  { employee_id: 5, name: "Arjun Das", status: "absent", checkin_at: null, checkout_at: null, duration_minutes: null },
  { employee_id: 4, name: "Nisha Nair", status: "checked_out", checkin_at: "2026-12-10T04:00:00", checkout_at: "2026-12-10T12:00:00", duration_minutes: 480 },
];

beforeEach(() => { vi.mocked(listAttendance).mockResolvedValue(ROWS); });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("Attendance", () => {
  it("lists those who checked in before those who did not, each linking to their route", async () => {
    render(<AttendanceView />);
    const links = await screen.findAllByRole("link", { name: /Open route/ });
    expect(links.map((l) => l.getAttribute("aria-label")?.split(".")[0])).toEqual(["Nisha Nair", "Arjun Das"]);
    expect(links[0].getAttribute("href")).toContain("/dashboard/field-map?userId=4&date=");
  });

  it("narrows the list from a summary figure", async () => {
    render(<AttendanceView />);
    fireEvent.click(await screen.findByRole("button", { name: "Absent: 1. Show only these." }));
    expect(screen.queryByRole("link", { name: /Nisha Nair/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Arjun Das/ })).toBeTruthy();
  });

  it("loads the previous day from the arrow", async () => {
    render(<AttendanceView />);
    await screen.findAllByRole("link", { name: /Open route/ });
    const first = vi.mocked(listAttendance).mock.calls[0][1];
    fireEvent.click(screen.getByRole("button", { name: "Previous day" }));
    await waitFor(() => expect(vi.mocked(listAttendance).mock.calls.at(-1)?.[1]).not.toBe(first));
  });
});

describe("timeline", () => {
  const open: AttendanceRow = { employee_id: 1, name: "A", status: "active", checkin_at: "2026-12-10T04:00:00", checkout_at: null, duration_minutes: null };

  it("does not count a past day with no check-out as still running", () => {
    const day = toDay(open, "2026-12-10", "2026-12-14", Date.parse("2026-12-14T06:00:00Z"));
    expect(day).toMatchObject({ running: false, unfinished: true, end: null });
  });

  it("stretches the axis to hold a day outside working hours", () => {
    const axis = axisFor([{ row: open, start: 6 * 60 + 10, end: 25 * 60, running: false, unfinished: false }]);
    expect([axis.from, axis.to]).toEqual([360, 1500]);
  });
});
