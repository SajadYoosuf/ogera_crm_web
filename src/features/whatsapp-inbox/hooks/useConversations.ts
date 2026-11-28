"use client";

/**
 * The inbox list. Loads every visible conversation, then polls for changes only (updated_since) while
 * the tab is visible, with a full reload now and then so conversations that were reassigned away drop out.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listConversations } from "../api";
import { byNewest, toConversation } from "../components/adapt";
import type { Conversation } from "../components/types";

export const LIST_POLL_MS = 10_000;
/** Every n-th poll is a full reload. */
const FULL_EVERY = 12;

export function useConversations() {
  const { token } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const since = useRef<string | undefined>(undefined);
  const polls = useRef(0);

  const load = useCallback(async (full: boolean) => {
    if (!token) return;
    const updatedSince = full ? undefined : since.current;
    try {
      const page = await listConversations(token, updatedSince);
      since.current = page.server_time;
      const rows = page.items.map(toConversation);
      setConversations((current) => {
        if (!updatedSince) return rows.sort(byNewest);
        if (rows.length === 0) return current;
        const byId = new Map(current.map((c) => [c.id, c]));
        for (const row of rows) byId.set(row.id, row);
        return [...byId.values()].sort(byNewest);
      });
      setError("");
    } catch (caught) {
      // Keep what is on screen; the list says it could not refresh.
      setError(caught instanceof ApiError ? caught.message : "Could not load conversations.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const first = window.setTimeout(() => { void load(true); }, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      polls.current += 1;
      void load(polls.current % FULL_EVERY === 0);
    }, LIST_POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  /** Apply a change we already know about (read, status, assignment) without waiting for the next poll. */
  const patch = useCallback((id: string, changes: Partial<Conversation>) => {
    setConversations((current) => current.map((c) => (c.id === id ? { ...c, ...changes } : c)));
  }, []);

  const reload = useCallback(() => load(true), [load]);

  return { conversations, loading, error, reload, patch };
}
