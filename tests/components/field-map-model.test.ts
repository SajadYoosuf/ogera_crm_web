import { describe, expect, it } from "vitest";
import type { RoutePoint } from "@/lib/api/staff-locations";
import { buildDay, distanceM, formatDistance, initials, shiftDay, summarise } from "@/features/field-map/fieldMapModel";

const at = (min: number, lat: number, lng: number, state: RoutePoint["state"]): RoutePoint => ({
  latitude: lat, longitude: lng, state, recordedAt: new Date(Date.UTC(2026, 11, 10, 4, min)).toISOString(),
});

describe("field map model", () => {
  it("groups pings near one spot into one stop and travel into one move", () => {
    const route = [
      at(0, 11.0, 76.0, "idle"), at(5, 11.0001, 76.0001, "idle"), at(10, 11.0002, 76.0, "idle"),
      at(15, 11.01, 76.0, "moving"), at(20, 11.02, 76.0, "moving"),
      at(25, 11.03, 76.0, "idle"), at(30, 11.0301, 76.0, "idle"),
    ];
    const day = buildDay({ route, events: [] });
    expect(day.map((d) => d.kind)).toEqual(["stop", "move", "stop"]);
    const first = day[0];
    expect(first.kind === "stop" && first.pings).toBe(3);
  });

  it("folds a one-ping idle report between places into the move around it", () => {
    const route = [
      at(0, 11.0, 76.0, "idle"), at(5, 11.0, 76.0, "idle"),
      at(10, 11.01, 76.0, "moving"), at(15, 11.02, 76.0, "idle"), at(20, 11.03, 76.0, "moving"),
      at(25, 11.05, 76.0, "idle"), at(30, 11.05, 76.0, "idle"),
    ];
    const day = buildDay({ route, events: [] });
    expect(day.map((d) => d.kind)).toEqual(["stop", "move", "stop"]);
    const move = day[1];
    expect(move.kind === "move" && move.distance).toBeGreaterThan(4000);
  });

  it("places events in time order and summarises the day", () => {
    const route = [at(0, 11.0, 76.0, "idle"), at(30, 11.01, 76.0, "moving")];
    const events = [{ type: "lead_added" as const, timestamp: route[0].recordedAt.replace(":00:", ":10:"), label: "Lead A", lat: null, lng: null, entity_id: 1, entity_type: "lead" as const }];
    const timeline = { route, events };
    const day = buildDay(timeline);
    expect(day.map((d) => d.kind)).toEqual(["stop", "event", "move"]);
    const summary = summarise(timeline, day);
    expect(summary.visits).toBe(1);
    expect(Math.round(summary.distance / 100)).toBe(11);
  });

  it("formats helpers", () => {
    expect(initials("shamil a")).toBe("SA");
    expect(initials("Ajmal")).toBe("AJ");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(formatDistance(850)).toBe("850 m");
    expect(formatDistance(12_340)).toBe("12 km");
    expect(distanceM({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0 })).toBe(0);
  });
});
