import { describe, expect, it } from "vitest";
import { defaultTaskRange, parseTaskState, serializeTaskState, toTaskFilters } from "@/features/reports/task/query";
import { stateNote, timingText } from "@/features/reports/task/format";
import type { TaskReportRow } from "@/features/reports/task/types";

const row = (over: Partial<TaskReportRow> = {}): TaskReportRow => ({
  id: 1, title: "Call back", type: "phone_call", type_label: "Phone Call", priority: "none", party_name: "Asha", party_type: "lead",
  assigned_to: 4, assigned_name: "Sam", status: "pending", due_at: null, completed_at: null, timing: null, late_hours: null,
  days_overdue: null, created_at: null, ...over,
});

describe("task report url state", () => {
  it("defaults to a month back and a fortnight ahead, and ignores a bad status", () => {
    expect(defaultTaskRange("2026-12-09")).toEqual({ from: "2026-11-10", to: "2026-12-23" });
    const state = parseTaskState(new URLSearchParams("status=done&employee=-2&page=0"), "2026-12-09");
    expect(state).toMatchObject({ from: "2026-11-10", to: "2026-12-23", status: undefined, employee: undefined, page: 1 });
  });

  it("keeps a valid status, orders a reversed range and round-trips", () => {
    const state = parseTaskState(new URLSearchParams("from=2026-12-09&to=2026-12-01&status=overdue&employee=4&page=3"));
    expect(state).toMatchObject({ from: "2026-12-01", to: "2026-12-09", status: "overdue", employee: 4, page: 3 });
    expect(parseTaskState(serializeTaskState(state))).toEqual(state);
    expect(toTaskFilters(state)).toEqual({ from: "2026-12-01", to: "2026-12-09", employee: 4, status: "overdue" });
  });
});

describe("task report text", () => {
  it("describes timing", () => {
    expect(timingText(row({ timing: "on_time" }))).toBe("On time");
    expect(timingText(row({ timing: "late", late_hours: 0.4 }))).toBe("< 1 h late");
    expect(timingText(row({ timing: "late", late_hours: 5.2 }))).toBe("5 h late");
    expect(timingText(row({ timing: "late", late_hours: 72 }))).toBe("3 d late");
    expect(timingText(row())).toBeNull();
  });

  it("notes overdue days", () => {
    expect(stateNote(row({ status: "overdue", days_overdue: 0 }), new Date())).toBe("Overdue today");
    expect(stateNote(row({ status: "overdue", days_overdue: 4 }), new Date())).toBe("4 d overdue");
    expect(stateNote(row(), new Date())).toBeNull();
  });
});
