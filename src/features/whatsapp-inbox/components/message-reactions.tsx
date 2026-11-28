"use client";

// Copied from wacrm src/components/inbox/message-reactions.tsx and groupReactions from
// src/lib/inbox/business-reaction.ts (MIT, © 2026 Arnas Donauskas). See THIRD_PARTY_NOTICES.md.
// Changed: the pills are shown only; adding our own reaction is plan Phase 4.

import { useMemo } from "react";
import { cn } from "@/features/whatsapp/ui/utils";
import type { MessageReaction } from "./types";

export function groupReactions(reactions: readonly MessageReaction[]) {
  const groups = new Map<string, { emoji: string; count: number; byBusiness: boolean }>();
  for (const r of reactions) {
    const byBusiness = r.actor_type === "agent";
    const existing = groups.get(r.emoji);
    if (existing) {
      existing.count += 1;
      existing.byBusiness = existing.byBusiness || byBusiness;
    } else {
      groups.set(r.emoji, { emoji: r.emoji, count: 1, byBusiness });
    }
  }
  return [...groups.values()];
}

export function MessageReactions({ reactions }: { reactions: MessageReaction[] }) {
  const groups = useMemo(() => groupReactions(reactions), [reactions]);

  if (groups.length === 0) return null;

  return (
    <div className="mt-1 flex flex-wrap gap-1">
      {groups.map((g) => (
        <span
          key={g.emoji}
          aria-label={`Reaction ${g.emoji}`}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] leading-none",
            g.byBusiness
              ? "border-primary/60 bg-primary/15 text-primary"
              : "border-border bg-muted/80 text-foreground",
          )}
        >
          <span className="text-sm leading-none">{g.emoji}</span>
          {g.count > 1 && <span>{g.count}</span>}
        </span>
      ))}
    </div>
  );
}
