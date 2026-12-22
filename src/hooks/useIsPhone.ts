"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 639px)";

// Some environments (older browsers, test runners) have no matchMedia; they count as "not a phone".
const canMatch = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

function subscribe(callback: () => void) {
  if (!canMatch()) return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

/**
 * True on a phone-sized screen (below Tailwind's sm). False on the server and on the first paint, so the page
 * hydrates the same everywhere and then switches. Use it only when the markup must differ; for looks, use CSS.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => (canMatch() ? window.matchMedia(QUERY).matches : false), () => false);
}
