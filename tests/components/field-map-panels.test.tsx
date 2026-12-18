// @vitest-environment jsdom
/**
 * Field map: the team on a chosen day, whether or not anyone is live.
 */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TeamPanel } from "@/features/field-map/FieldMapPanels";
import { stopNumbers, teamRows, type DayEntry } from "@/features/field-map/fieldMapModel";
import type { AttendanceRow } from "@/lib/api/attendance";
import type { LiveStaff } from "@/lib/api/staff-locations";

const ATTENDANCE: AttendanceRow[] = [
  { employee_id: 1, name: "Absent Ali", status: "absent", checkin_at: null, checkout_at: null, duration_minutes: null },
  { employee_id: 2, name: "Done Devi", status: "checked_out", checkin_at: "2026-12-10T04:00:00", checkout_at: "2026-12-10T12:00:00", duration_minutes: 480 },
  { employee_id: 3, name: "Out Omar", status: "active", checkin_at: "2026-12-10T04:00:00", checkout_at: null, duration_minutes: null },
];
const LIVE: LiveStaff[] = [
  { userId: 3, name: "Out Omar", phone: null, latitude: 11.2, longitude: 75.7, recordedAt: "2026-12-10T05:00:00", state: "moving", colorIndex: 0 },
];

afterEach(cleanup);

describe("team on a day", () => {
  it("lists everyone, with live status only for today", () => {
    expect(teamRows(ATTENDANCE, LIVE, true).map((r) => [r.name, r.key])).toEqual([["Out Omar", "moving"], ["Done Devi", "done"], ["Absent Ali", "absent"]]);
    expect(teamRows(ATTENDANCE, LIVE, false).map((r) => r.key)).toEqual(["in", "done", "absent"]);
  });

  it("opens a person who is not on the live map", () => {
    const onSelect = vi.fn();
    render(<TeamPanel rows={teamRows(ATTENDANCE, [], false)} date="2026-12-10" onDate={vi.fn()} loading={false} error={null} onSelect={onSelect} addressOf={() => undefined} />);
    expect(screen.getByText("2 of 3 checked in")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Done Devi/ }));
    expect(onSelect).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole("radio", { name: /Not checked in/ }));
    expect(screen.queryByRole("button", { name: /Done Devi/ })).toBeNull();
  });
});

describe("stop numbers", () => {
  it("numbers stops in order and skips moves", () => {
    const entries = [{ kind: "stop", id: "a" }, { kind: "move", id: "b" }, { kind: "stop", id: "c" }] as DayEntry[];
    expect([...stopNumbers(entries)]).toEqual([["a", 1], ["c", 2]]);
  });
});
