"use client";

import { useEffect, useMemo, useState } from "react";
import type { RoutePoint } from "@/lib/api/staff-locations";
import type { DayEntry } from "./fieldMapModel";
import { matchToRoads, movePoints, sortRoute, thin, type LatLng, type RoadPath } from "./roadRoute";

export type RoadState = {
  paths: Record<string, RoadPath>;
  /** Journeys in the day, how many have an answer, and how many could not be put on a road. */
  progress: { total: number; done: number; failed: number };
};

const WORKERS = 3; // a few at a time: quicker than one by one, gentle on the shared routing server

/** The key a move's road path is stored under: a live journey that grows gets a new key, so its old path is not reused. */
export const roadKey = (move: Extract<DayEntry, { kind: "move" }>) => `${move.id}:${move.end.recordedAt}`;

/**
 * Fits each move of the day to the road network, a few journeys at a time so the map fills in as answers arrive.
 * Keyed by move id; ids carry the move's start time, so another person or day never reads these paths.
 */
export function useRoadRoutes(route: RoutePoint[], entries: DayEntry[]): RoadState {
  const moves = useMemo(() => entries.filter((e): e is Extract<DayEntry, { kind: "move" }> => e.kind === "move"), [entries]);
  const [paths, setPaths] = useState<Record<string, RoadPath>>({});
  const [progress, setProgress] = useState({ total: 0, done: 0, failed: 0 });

  useEffect(() => {
    const controller = new AbortController();
    const sorted = sortRoute(route);
    const jobs = moves.map((move) => ({ key: roadKey(move), points: movePoints(sorted, move.start, move.end).map((p) => [p.latitude, p.longitude] as LatLng) }));
    // Progress starts over for each new set of journeys. Returning the same object when nothing changed keeps an
    // unchanged (for example empty) day from re-rendering, so this effect can never feed itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- progress starts over for each new set of journeys
    setProgress((prev) => (prev.total === jobs.length && prev.done === 0 && prev.failed === 0 ? prev : { total: jobs.length, done: 0, failed: 0 }));
    let next = 0;
    let done = 0;
    let failed = 0;

    const worker = async () => {
      while (next < jobs.length) {
        const job = jobs[next++];
        const path = await matchToRoads(job.points, controller.signal);
        if (controller.signal.aborted) return;
        if (path) setPaths((prev) => ({ ...prev, [job.key]: path }));
        // A journey with no distance to speak of (one spot) has nothing to fit and is not a failure.
        else if (thin(job.points).length >= 2) failed += 1;
        done += 1;
        setProgress({ total: jobs.length, done, failed });
      }
    };
    void Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, worker));
    return () => controller.abort();
  }, [moves, route]);

  return { paths, progress };
}
