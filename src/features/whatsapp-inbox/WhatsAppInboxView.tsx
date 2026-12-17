"use client";

/**
 * WhatsAppInboxView — the sidebar WhatsApp page.
 *
 * Three panels: conversation list | message thread | lead info. On phones only one
 * panel shows at a time (list, then thread, with a Back button).
 * Live: a server-sent-events stream tells us when a chat changes, so new messages and delivery ticks show
 * within a second or two. A slow poll (60 s) stays as a safety net if the stream is blocked.
 * ?lead={id} pre-selects that lead's conversation (used by the notification bell).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import {
  INBOX_UNREAD_EVENT,
  listInboxConversations,
  type ConversationSummary,
} from "./api";
import { subscribeInboxStream } from "./stream";
import ConversationList from "./ConversationList";
import LeadInfoPanel from "./LeadInfoPanel";
import MessageThread from "./MessageThread";

const POLL_MS = 60_000;
const SEARCH_DEBOUNCE_MS = 300;

export default function WhatsAppInboxView() {
  const { token } = useAuth();
  const searchParams = useSearchParams();
  const linkedLead = Number(searchParams.get("lead"));

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // ?lead=ID opens that lead's chat once the list is loaded
  const [pendingLead, setPendingLead] = useState<number | null>(Number.isInteger(linkedLead) && linkedLead > 0 ? linkedLead : null);
  // Bumped when the server says the open chat changed, so the thread reloads its messages
  const [liveTick, setLiveTick] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [desktopInfoOpen, setDesktopInfoOpen] = useState(true);

  function toggleDetails() {
    if (window.matchMedia("(min-width: 1280px)").matches) setDesktopInfoOpen((open) => !open);
    else setShowInfo(true);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const page = await listInboxConversations(token, query);
      setConversations(page.items);
      setError("");
      setPendingLead((lead) => {
        if (lead === null) return null;
        const match = page.items.find((c) => c.lead_id === lead);
        if (match) setSelectedId(match.id);
        return null;
      });
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load conversations.");
    } finally {
      setLoading(false);
    }
  }, [token, query]);

  useEffect(() => {
    const first = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  // Live updates: reload the list when any chat changes, and the open thread when it is the one that changed.
  const selectedRef = useRef<number | null>(null);
  useEffect(() => { selectedRef.current = selectedId; }, [selectedId]);
  useEffect(() => {
    if (!token) return;
    return subscribeInboxStream(
      token,
      (id) => {
        void load();
        window.dispatchEvent(new Event(INBOX_UNREAD_EVENT));
        if (id === selectedRef.current) setLiveTick((n) => n + 1);
      },
      () => { void load(); setLiveTick((n) => n + 1); },
    );
  }, [token, load]);

  // A message was read or sent: refresh the list and tell the sidebar badge.
  const refreshAll = useCallback(() => {
    void load();
    window.dispatchEvent(new Event(INBOX_UNREAD_EVENT));
  }, [load]);

  function select(conversationId: number) {
    setSelectedId(conversationId);
    setShowInfo(false);
    setConversations((cur) => cur.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c)));
  }

  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="flex h-dvh min-h-0 flex-col pt-16 lg:h-screen lg:pt-0">
      <header className="flex shrink-0 items-center gap-3 border-b border-[#EFEFF2] bg-white px-4 py-3">
        {selectedId !== null && (
          <button type="button" onClick={() => setSelectedId(null)} aria-label="Back to conversations"
            className="inline-flex h-11 items-center rounded-lg border border-[#DEE1E5] px-3 text-sm font-semibold text-[#4B5060] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] lg:hidden">
            ← Back
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-[#1A1C21]">WhatsApp Inbox</h1>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <section className={`${selectedId !== null ? "hidden lg:flex" : "flex"} w-full min-h-0 flex-col border-r border-[#EFEFF2] lg:w-[320px] lg:shrink-0`}>
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            onSelect={select}
            search={search}
            onSearchChange={setSearch}
            loading={loading}
            error={error}
            onRetry={() => void load()}
          />
        </section>

        <section className={`${selectedId === null ? "hidden lg:flex" : "flex"} min-h-0 min-w-0 flex-1 flex-col`}>
          {selectedId === null ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-[#F7F8FA] bg-[url('/inbox-doodle.svg')] bg-repeat p-6">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EEF0F3]">
                <svg className="h-8 w-8 text-[#6B7080]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h3 className="mt-4 text-sm font-medium text-[#4B5060]">Select a conversation</h3>
              <p className="mt-1 text-xs text-[#6B7080]">Choose a conversation from the left to start messaging</p>
            </div>
          ) : (
            <MessageThread
              key={selectedId}
              conversation={selected}
              conversationId={selectedId}
              liveTick={liveTick}
              onRead={refreshAll}
              onSent={refreshAll}
              onChanged={refreshAll}
              onToggleInfo={toggleDetails}
              detailsOpen={desktopInfoOpen}
            />
          )}
        </section>

        {selectedId !== null && (
          // Below xl this panel is a full-screen sheet opened from "Lead details"; at xl it is a fixed side column.
          <aside aria-label="Customer details"
            className={`${showInfo ? "fixed inset-0 z-40 flex flex-col pt-16 xl:static xl:pt-0" : "hidden"} min-h-0 overflow-y-auto bg-white ${desktopInfoOpen ? "xl:flex" : "xl:hidden"} xl:w-[280px] xl:shrink-0 xl:border-l xl:border-[#EFEFF2]`}>
            <div className="flex shrink-0 items-center justify-between border-b border-[#EFEFF2] px-4 py-3 xl:hidden">
              <h2 className="text-base font-bold text-[#1A1C21]">Customer details</h2>
              <button type="button" onClick={() => setShowInfo(false)}
                className="inline-flex h-11 items-center rounded-lg border border-[#DEE1E5] px-3 text-sm font-semibold text-[#4B5060] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">
                Close
              </button>
            </div>
            <LeadInfoPanel key={selectedId} conversation={selected} onAssigned={refreshAll} />
          </aside>
        )}
      </div>
    </div>
  );
}
