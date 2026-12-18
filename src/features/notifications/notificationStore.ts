import { ApiError } from "@/lib/api/auth";
import { listNotifications, type AppNotification } from "./api";
import { subscribeNotificationStream } from "./stream";

/*
 * One notification list and one live connection for the whole browser tab, shared by every bell on screen.
 * Each page has its own top bar, so without this every page change closed the stream, opened a new one and
 * fetched the list twice. Now the connection stays open while pages change, and closes a few seconds after
 * the last bell goes away (signed out, or a page without a bell).
 */

export type NotificationState = { items: AppNotification[]; unread: number; error: string; loaded: boolean };

const EMPTY: NotificationState = { items: [], unread: 0, error: "", loaded: false };
const KEEP_OPEN_MS = 5_000;

let state: NotificationState = EMPTY;
let token: string | null = null;
let stopStream: (() => void) | null = null;
let closeTimer: number | undefined;
let inFlight: Promise<void> | null = null;
let again: Promise<void> | null = null;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function getNotificationState(): NotificationState {
  return state;
}

export function setNotificationState(update: (current: NotificationState) => NotificationState) {
  state = update(state);
  emit();
}

/**
 * Fetches the list. A call made while one is running waits for it and then fetches once more, so a
 * notification pushed mid-fetch is not missed; any number of such calls share that one extra fetch.
 */
export function reloadNotifications(): Promise<void> {
  if (!token) return Promise.resolve();
  if (inFlight) {
    again ??= inFlight.then(() => { again = null; return reloadNotifications(); });
    return again;
  }
  const current = token;
  inFlight = listNotifications(current)
    .then((data) => { if (token === current) setNotificationState(() => ({ items: data.items, unread: data.unread_count, error: "", loaded: true })); })
    .catch((caught) => {
      if (token === current) setNotificationState((s) => ({ ...s, loaded: true, error: caught instanceof ApiError ? caught.message : "Could not load notifications." }));
    })
    .finally(() => { inFlight = null; });
  return inFlight;
}

/** Drops the shared list and connection. Used on sign-out paths and by tests. */
export function resetNotifications() {
  window.clearTimeout(closeTimer);
  close();
  listeners.clear();
}

function close() {
  stopStream?.();
  stopStream = null;
  token = null;
  state = EMPTY;
}

/** A bell is on screen for this token. Returns the function to call when it goes. */
export function subscribeNotifications(nextToken: string, listener: () => void): () => void {
  window.clearTimeout(closeTimer);
  if (token !== nextToken) {
    close();
    token = nextToken;
    // The stream's connect callback loads the list (and reloads it after every reconnect); a push reloads it too.
    stopStream = subscribeNotificationStream(nextToken, () => { void reloadNotifications(); }, () => { void reloadNotifications(); });
    // Load now as well, so the bell fills in even while the stream cannot connect.
    void reloadNotifications();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) closeTimer = window.setTimeout(close, KEEP_OPEN_MS);
  };
}
