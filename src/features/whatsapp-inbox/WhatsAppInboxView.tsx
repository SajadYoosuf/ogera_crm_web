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
import NavbarUserSection from "@/components/NavbarUserSection";
import { PAGE_TOP_BAR_ACTIONS_SINGLE, PAGE_TOP_BAR_SINGLE, PAGE_TOP_BAR_TITLE } from "@/components/pageTopBar";
import { Button, Card, EmptyState } from "@/components/ui";
import WhatsAppSwitch from "@/features/whatsapp-broadcast/WhatsAppSwitch";
import { playNewMessageSound } from "./notify";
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
  const [, setPendingLead] = useState<number | null>(Number.isInteger(linkedLead) && linkedLead > 0 ? linkedLead : null);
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

  const selectedRef = useRef<number | null>(null);
  const lastUnread = useRef<number | null>(null);
  const load = useCallback(async () => {
    if (!token) return;
    try {
      const page = await listInboxConversations(token, query);
      setConversations(page.items);
      setError("");
      // A soft sound when the unread total goes up (not on the first load, and not for the chat that is open).
      const unread = page.items.reduce((n, c) => (c.id === selectedRef.current ? n : n + c.unread_count), 0);
      if (lastUnread.current !== null && unread > lastUnread.current) playNewMessageSound();
      lastUnread.current = unread;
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
    <div className="flex min-h-0 flex-1 flex-col">
      <header className={PAGE_TOP_BAR_SINGLE}>
        <div className={`${PAGE_TOP_BAR_TITLE} gap-3`}>
          <h1 className="truncate text-[22px] font-semibold tracking-[-0.015em] text-navy-900 sm:text-2xl">WhatsApp</h1>
          <WhatsAppSwitch current="inbox" />
        </div>
        <div className={PAGE_TOP_BAR_ACTIONS_SINGLE}>
          <NavbarUserSection />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 p-3 sm:px-7 sm:pb-6 sm:pt-5">
        <Card padded={false} className="flex min-h-0 flex-1">
          <section aria-label="Conversations" className={`${selectedId !== null ? "hidden lg:flex" : "flex"} min-h-0 w-full flex-col border-navy-100 lg:w-[340px] lg:shrink-0 lg:border-r`}>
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

          <section aria-label="Conversation" className={`${selectedId === null ? "hidden lg:flex" : "flex"} min-h-0 min-w-0 flex-1 flex-col`}>
            {selectedId === null ? (
              <EmptyState
                icon="inbox"
                title="Select a conversation"
                description="Choose a chat on the left to read it and reply. New messages appear here by themselves."
                className="my-auto"
              />
            ) : (
              <MessageThread
                key={selectedId}
                conversation={selected}
                conversationId={selectedId}
                liveTick={liveTick}
                onRead={refreshAll}
                onSent={refreshAll}
                onChanged={refreshAll}
                onBack={() => setSelectedId(null)}
                onToggleInfo={toggleDetails}
                detailsOpen={desktopInfoOpen}
              />
            )}
          </section>

          {selectedId !== null && (
            // Below xl this panel is a full-screen sheet opened from the details button; at xl it is a fixed side column.
            <aside aria-label="Customer details"
              className={`${showInfo ? "fixed inset-0 z-40 flex flex-col bg-white pt-16 xl:static xl:pt-0" : "hidden"} min-h-0 overflow-y-auto bg-white ${desktopInfoOpen ? "xl:flex xl:flex-col" : "xl:hidden"} xl:w-[300px] xl:shrink-0 xl:border-l xl:border-navy-100`}>
              <div className="flex shrink-0 items-center justify-between border-b border-navy-100 px-4 py-3 xl:hidden">
                <h2 className="text-base font-semibold text-navy-900">Customer details</h2>
                <Button onClick={() => setShowInfo(false)}>Close</Button>
              </div>
              <LeadInfoPanel key={selectedId} conversation={selected} onAssigned={refreshAll} />
            </aside>
          )}
        </Card>
      </div>
    </div>
  );
}
