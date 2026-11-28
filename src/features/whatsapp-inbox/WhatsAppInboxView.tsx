"use client";

/**
 * WhatsAppInboxView — the sidebar WhatsApp page, laid out as wacrm's inbox page:
 * conversation list | message thread | contact panel. On phones only one of the first two shows at a
 * time (list, then thread, with a Back button).
 * ?conversation=, ?lead= or ?contact= pre-selects a conversation (used by the bell and the dashboard).
 */

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Toaster } from "sonner";
import { cn } from "@/features/whatsapp/ui/utils";
import { ConversationList } from "./components/conversation-list";
import { MessageThread } from "./components/message-thread";
import { parseInboxFilter } from "./components/inbox-filters";
import type { Conversation } from "./components/types";
import { useConversations } from "./hooks/useConversations";
import ContactInfoPanel from "./ContactInfoPanel";
import ConversationPane from "./ConversationPane";
import LeadInfoPanel from "./LeadInfoPanel";

type Link = { key: "conversation" | "lead" | "contact"; value: number } | null;

function readLink(params: URLSearchParams): Link {
  for (const key of ["conversation", "lead", "contact"] as const) {
    const value = Number(params.get(key));
    if (Number.isInteger(value) && value > 0) return { key, value };
  }
  return null;
}

function matches(conversation: Conversation, link: NonNullable<Link>): boolean {
  if (link.key === "conversation") return conversation.id === String(link.value);
  return (link.key === "lead" ? conversation.lead_id : conversation.contact_id) === link.value;
}

const noop = () => undefined;

export default function WhatsAppInboxView() {
  const searchParams = useSearchParams();
  const link = readLink(new URLSearchParams(searchParams.toString()));
  const { conversations, loading, error, reload, patch } = useConversations();
  // undefined: nothing chosen yet, so a deep link decides; null: the user went back to the list.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const [panelOpen, setPanelOpen] = useState(true);

  const linked = link ? conversations.find((c) => matches(c, link)) : undefined;
  const selectedId = chosen === undefined ? (linked?.id ?? null) : chosen;
  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const linkMissed = !!link && !linked && !loading && !error && chosen === undefined;

  return (
    <div className="wa-theme flex h-dvh min-h-0 flex-col overflow-hidden bg-card pt-16 lg:pt-0">
      <h1 className="sr-only">WhatsApp</h1>
      {linkMissed && (
        <p role="status" className="shrink-0 border-b border-border bg-muted px-4 py-2 text-center text-xs text-foreground">
          No WhatsApp conversation found for that link yet.
        </p>
      )}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Hidden on phones when a conversation is open, so the thread has the full width. */}
        <div className={cn("flex h-full min-w-0 flex-1 lg:flex-none", selected ? "hidden lg:flex" : "flex")}>
          <ConversationList
            activeConversationId={selected?.id ?? null}
            onSelect={(c) => setChosen(c.id)}
            conversations={conversations}
            loading={loading}
            error={error}
            onRetry={() => void reload()}
            initialFilter={parseInboxFilter(searchParams.get("filter"))}
          />
        </div>

        {/* `min-w-0` is load-bearing: without it wide content pushes the panels off-screen. */}
        <div className={cn("flex h-full min-w-0 flex-1 lg:flex", selected ? "flex" : "hidden lg:flex")}>
          {selected ? (
            <ConversationPane
              key={selected.id}
              conversation={selected}
              onPatch={patch}
              onReload={() => void reload()}
              onBack={() => setChosen(null)}
              contactPanelOpen={panelOpen}
              onToggleContactPanel={() => setPanelOpen((open) => !open)}
            />
          ) : (
            <MessageThread
              conversation={null} messages={[]} loading={false} error="" onRetry={noop} hasOlder={false}
              loadingOlder={false} onLoadOlder={noop} onStatusChange={noop} assignees={null} onAssign={noop}
            />
          )}
        </div>

        {selected && panelOpen && (
          <aside className="hidden w-[280px] shrink-0 overflow-y-auto border-l border-border bg-card xl:block">
            {selected.lead_id !== null ? (
              // Remounts when the owner changes from the thread's assign menu.
              <LeadInfoPanel key={`${selected.lead_id}-${selected.assigned_agent_id}`} leadId={selected.lead_id} onAssigned={() => void reload()} />
            ) : (
              <ContactInfoPanel conversation={selected} />
            )}
          </aside>
        )}
      </div>
      <Toaster position="top-center" />
    </div>
  );
}
