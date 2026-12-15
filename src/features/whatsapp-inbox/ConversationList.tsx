"use client";

/** ConversationList — the left panel: search box plus one row per WhatsApp conversation. */

import { useState } from "react";
import { timeAgo } from "@/features/notifications/NotificationBell";
import type { ConversationSummary } from "./api";
import Spinner from "@/components/Spinner";

function preview(c: ConversationSummary): string {
  const m = c.last_message;
  if (m.content_type === "template") return `Template: ${m.template_name ?? ""}`;
  const body = m.body ?? `[${m.content_type}]`;
  return m.direction === "out" ? `You: ${body}` : body;
}

type Filter = "all" | "unread" | "assigned" | "unassigned";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "assigned", label: "Assigned" },
  { key: "unassigned", label: "Unassigned" },
];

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
  onSelect: (leadId: number) => void;
  search: string;
  onSearchChange: (value: string) => void;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [tagFilter, setTagFilter] = useState("");

  const allTags = Array.from(new Set(conversations.flatMap((c) => c.tags ?? []))).sort();

  const filtered = conversations.filter((c) => {
    if (tagFilter && !(c.tags ?? []).includes(tagFilter)) return false;
    if (filter === "unread") return c.unread_count > 0;
    if (filter === "assigned") return !!c.assigned_name;
    if (filter === "unassigned") return !c.assigned_name;
    return true;
  });
  const narrowed = filter !== "all" || tagFilter !== "";

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="space-y-2 border-b border-[#EFEFF2] p-3">
        <div className="relative">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
          <input
            type="search"
            aria-label="Search conversations"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name or phone"
            className="h-11 w-full rounded-lg border border-[#DEE1E5] pl-9 pr-3 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A] md:h-9 md:text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Filter conversations"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
            className="h-9 w-full rounded-lg border border-[#DEE1E5] bg-white px-2 text-sm font-medium text-[#4B5060] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
          >
            {FILTERS.map(({ key, label }) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="h-9 w-full rounded-lg border border-[#DEE1E5] bg-white px-2 text-sm font-medium text-[#4B5060] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]"
          >
            <option value="">Tags</option>
            {allTags.map((tag) => (
              <option key={tag} value={tag}>{tag}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {loading && conversations.length === 0 && (
          <div className="flex items-center justify-center gap-2 p-4">
            <Spinner size="sm" /><span className="text-sm text-gray-500">Loading conversations…</span>
          </div>
        )}
        {error && (
          <div role="alert" className="p-4 text-center text-sm text-red-600">
            {error}
            <button type="button" onClick={onRetry} className="ml-2 font-semibold underline">Retry</button>
          </div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className="p-6 text-center">
            <p className="text-sm text-[#4B5060]">
              {search.trim() ? "No conversations match your search." : narrowed ? "No conversations match these filters." : "No WhatsApp conversations yet."}
            </p>
            {search.trim()
              ? <button type="button" onClick={() => onSearchChange("")} className="mt-2 min-h-11 px-3 text-sm font-semibold text-[#0E4D3A] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">Clear search</button>
              : narrowed
              ? <button type="button" onClick={() => { setFilter("all"); setTagFilter(""); }} className="mt-2 min-h-11 px-3 text-sm font-semibold text-[#0E4D3A] underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E4D3A]">Show all</button>
              : <p className="mt-1 text-xs text-[#6B7080]">Replies from your leads will appear here.</p>}
          </div>
        )}
        <ul>
          {filtered.map((c) => {
            const active = c.lead_id === selectedId;
            return (
              <li key={c.lead_id}>
                <button
                  type="button"
                  onClick={() => onSelect(c.lead_id)}
                  aria-current={active ? "true" : undefined}
                  className={`flex min-h-16 w-full items-center gap-3 border-b border-[#F3F3F5] px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0E4D3A] ${active ? "bg-[#EAF6F0]" : "hover:bg-[#F8F8FA]"}`}
                >
                  <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0E7A4B] text-sm font-bold text-white">
                    {c.lead_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${c.unread_count > 0 ? "font-bold" : "font-semibold"} text-[#1A1C21]`}>{c.lead_name}</span>
                      <span className="shrink-0 text-[11px] text-[#6B7080]">{timeAgo(c.last_message.created_at)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-2">
                      <span className={`truncate text-xs ${c.unread_count > 0 ? "text-[#1A1C21]" : "text-[#6B7080]"}`}>{preview(c)}</span>
                      {c.unread_count > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#0E7A4B] px-1.5 text-[11px] font-bold text-white">
                          {c.unread_count > 99 ? "99+" : c.unread_count}
                        </span>
                      )}
                    </span>
                    {c.assigned_name && <span className="mt-0.5 block truncate text-[11px] text-[#6B7080]">Assigned: {c.assigned_name}</span>}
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
