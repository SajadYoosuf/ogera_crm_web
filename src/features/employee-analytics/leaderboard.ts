/** Who gets a place on the leaderboard, and which place. */

import type { LeaderboardData } from "./types";

export type Entry = LeaderboardData["entries"][number];
export type Placed = Entry & { place: number };

/**
 * Equal figures share a place (1, 1, 3), so nobody is put ahead by the alphabet.
 * Where more is better, nothing sold or nothing done earns no place. Where less is better, zero is the best score.
 */
export function standings(entries: Entry[], better: "high" | "low") {
  const eligible = (e: Entry) => e.value !== null && (better === "low" || Number(e.value) > 0);
  const beats = (a: Entry, b: Entry) => (better === "high" ? Number(a.value) > Number(b.value) : Number(a.value) < Number(b.value));
  const scored = entries.filter(eligible);
  const placed: Placed[] = scored
    .map((e) => ({ ...e, place: 1 + scored.filter((o) => beats(o, e)).length }))
    .sort((a, b) => a.place - b.place || a.name.localeCompare(b.name));
  // A podium needs three or fewer people in the first three places; a wide tie reads better as a list.
  const top = placed.filter((e) => e.place <= 3);
  const podium = top.length <= 3 ? top : [];
  return { podium, rest: placed.slice(podium.length), unplaced: entries.filter((e) => !eligible(e)) };
}
