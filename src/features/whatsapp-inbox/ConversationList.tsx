"use client";

/**
 * ConversationList — the left column: search, a quick filter, then one row per WhatsApp chat.
 *
 * Built for one job: see who is waiting for an answer. Unread chats are bold with a green count, a chat
 * whose 24-hour window has closed carries a clock, and a chat nobody owns says "Unassigned" in amber.
 */

import { useState } from "react";
import { timeAgo } from "@/features/notifications/NotificationBell";
import { EmptyState, ErrorState, PersonChip, SegmentedControl, Skeleton, UiIcon, cn } from "@/components/ui";
import type { ConversationSummary } from "./api";

type Filter = "all" | "unread" | "unassigned";

function initial(name: string): string {
  return name.replace(/^\+/, "").trim().charAt(0).toUpperCase() || "?";
}

export default function ConversationList({
  conversations,
  selectedId,
  onSelect,
  search,
  onSearchChange,
  loading,
  error,
  onRetry,
}: {
  conversations: ConversationSummary[];
  selectedId: number | null;
  onSelect: (conversationId: number) => void;
  search: string;
  onSearchChange: (value: string) => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const unread = conversations.filter((c) => c.unread_count > 0).length;
  const filtered = conversations.filter((c) => {
    if (filter === "unread") return c.unread_count > 0;
    if (filter === "unassigned") return !c.owner_name;
    return true;
  });
  const narrowed = filter !== "all";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-navy-100 p-3 sm:p-4">
        <div className="relative">
          <UiIcon name="search" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-navy-500" />
          <input
            type="search"
            aria-label="Search conversations"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name or phone"
            className="crm-input pl-9"
          />
        </div>
        <SegmentedControl
          label="Filter conversations"
          value={filter}
          onValueChange={(v) => setFilter(v as Filter)}
          options={[
            { value: "all", label: "All" },
            { value: "unread", label: unread > 0 ? `Unread · ${unread}` : "Unread" },
            { value: "unassigned", label: "Unassigned" },
          ]}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading && conversations.length === 0 && (
          <ul aria-label="Loading conversations" className="divide-y divide-navy-100">
            {[0, 1, 2, 3, 4].map((n) => (
              <li key={n} className="flex items-center gap-3 px-4 py-3.5">
                <Skeleton className="size-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <div className="p-4">
            <ErrorState title="Couldn't load conversations" description={error} onRetry={onRetry} className="py-8" />
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <EmptyState
            icon="inbox"
            title={search.trim() ? "No conversations match your search." : narrowed ? "No conversations match these filters." : "No WhatsApp conversations yet."}
            description={search.trim() || narrowed ? undefined : "When a customer writes to your WhatsApp number, the chat appears here."}
            action={
              search.trim()
                ? <button type="button" onClick={() => onSearchChange("")} className="min-h-11 px-3 text-sm font-semibold text-brand-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">Clear search</button>
                : narrowed
                  ? <button type="button" onClick={() => setFilter("all")} className="min-h-11 px-3 text-sm font-semibold text-brand-700 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600">Show all</button>
                  : undefined
            }
          />
        )}

        <ul className="divide-y divide-navy-100">
          {filtered.map((c) => {
            const active = c.id === selectedId;
            const hasUnread = c.unread_count > 0;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "relative flex min-h-[72px] w-full items-start gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600",
                    active ? "bg-brand-50" : "hover:bg-navy-50",
                  )}
                >
                  {active && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-brand-600" />}
                  <span aria-hidden="true" className={cn("mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold", hasUnread ? "bg-brand-600 text-white" : "bg-navy-100 text-navy-600")}>
                    {initial(c.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm text-navy-900", hasUnread ? "font-semibold" : "font-medium")}>{c.name}</span>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] text-navy-500">
                        {!c.window_open && (
                          <span title="24-hour window closed: a template is needed" role="img" aria-label="24-hour window closed">
                            <UiIcon name="clock" className="size-3.5" />
                          </span>
                        )}
                        {c.last_message_at ? timeAgo(c.last_message_at) : ""}
                      </span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13px]", hasUnread ? "font-medium text-navy-800" : "text-navy-500")}>{c.last_message_text ?? "No messages yet"}</span>
                      {hasUnread && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white">
                          {c.unread_count > 99 ? "99+" : c.unread_count}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 flex">
                      <PersonChip name={c.owner_name} className="text-xs" />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
