"use client";

/**
 * One conversation's messages: the newest page, refreshed while the tab is visible, plus earlier pages on
 * request. Use one instance per conversation (the view mounts its owner with key={conversationId}).
 */

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { listMessages, sendMessage, sendReaction as apiSendReaction } from "../api";
import { toMessage } from "../components/adapt";
import type { Message } from "../components/types";

export const THREAD_POLL_MS = 10_000;

/** Newer rows replace older copies of the same message; ids only grow, so they give the order. */
function merge(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => Number(a.id) - Number(b.id));
}

export function useThread(conversationId: string) {
  const { token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasOlder, setHasOlder] = useState<boolean | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const page = await listMessages(token, conversationId);
      setMessages((current) => merge(current, page.items.map(toMessage)));
      // Only the first load says whether there is history before the newest page.
      setHasOlder((known) => known ?? page.has_more);
      setError("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load messages.");
    } finally {
      setLoading(false);
    }
  }, [token, conversationId]);

  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, THREAD_POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  const loadOlder = useCallback(async () => {
    const oldest = messages[0];
    if (!token || !oldest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await listMessages(token, conversationId, oldest.id);
      setMessages((current) => merge(current, page.items.map(toMessage)));
      setHasOlder(page.has_more);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load older messages.");
    } finally {
      setLoadingOlder(false);
    }
  }, [token, conversationId, messages, loadingOlder]);

  const send = useCallback(async (body: Parameters<typeof sendMessage>[2]) => {
    if (!token) return;
    const sent = await sendMessage(token, conversationId, body);
    setMessages((current) => merge(current, [toMessage(sent)]));
  }, [token, conversationId]);

  const sendReaction = useCallback(async (wamid: string, emoji: string) => {
    if (!token) return;
    await apiSendReaction(token, conversationId, wamid, emoji);
    await load();
  }, [token, conversationId, load]);

  return { messages, loading, error, hasOlder: hasOlder === true, loadingOlder, reload: load, loadOlder, send, sendReaction };
}
