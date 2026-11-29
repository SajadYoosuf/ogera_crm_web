"use client";

// Copied from wacrm src/components/inbox/message-actions.tsx and lib/inbox/context-menu.ts
// (MIT, © 2026 Arnas Donauskas). See THIRD_PARTY_NOTICES.md. Changed: Reply and emoji reactions
// added in Phase 4; this component also owns each message row's alignment and 75% width cap.

import { useRef, useState, type ReactNode } from "react";
import { Copy, CornerUpLeft } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/features/whatsapp/ui/utils";
import type { Message } from "./types";
import { useTranslations } from "./i18n";

const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

function shouldOpenTouchToolbar({ pointerType, coarsePointer, onLink }: { pointerType: string | null; coarsePointer: boolean; onLink: boolean }) {
  if (onLink) return false;
  if (pointerType) return pointerType === "touch";
  return coarsePointer;
}

export function MessageActions({
  message,
  children,
  onReply,
  onReact,
}: {
  message: Message;
  children: ReactNode;
  onReply?: (msg: Message) => void;
  onReact?: (msg: Message, emoji: string) => void;
}) {
  const t = useTranslations("actions");

  // Touch devices have no hover. Long-press fires `contextmenu`; we capture
  // it, suppress the native menu, and pin the toolbar open until the user
  // interacts elsewhere.
  const [touchOpen, setTouchOpen] = useState(false);
  const lastPointerType = useRef<string | null>(null);

  const isAgent = message.sender_type === "agent";

  const handleContextMenu = (e: React.MouseEvent) => {
    const target = e.target instanceof Element ? e.target : null;
    const openToolbar = shouldOpenTouchToolbar({
      pointerType: lastPointerType.current,
      coarsePointer: window.matchMedia("(hover: none) and (pointer: coarse)").matches,
      onLink: Boolean(target?.closest("a[href]")),
    });
    if (!openToolbar) return;
    e.preventDefault();
    setTouchOpen(true);
  };

  const handleCopy = async () => {
    const text = message.content_text ?? "";
    if (!text) {
      toast.error(t("nothingToCopy"));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
    setTouchOpen(false);
  };

  const handleReply = () => {
    onReply?.(message);
    setTouchOpen(false);
  };

  const handleReact = (emoji: string) => {
    onReact?.(message, emoji);
    setTouchOpen(false);
  };

  // Row alignment lives here (not in MessageBubble) so the `group/actions`
  // hover region matches the bubble's content width — hovering empty space
  // in the row no longer reveals the toolbar.
  return (
    <div
      className={cn(
        "flex w-full",
        isAgent ? "justify-end" : "justify-start",
      )}
      onPointerDown={(e) => {
        lastPointerType.current = e.pointerType;
      }}
      onContextMenu={handleContextMenu}
      onBlur={() => setTouchOpen(false)}
    >
      {/* `min-w-0` lets this flex child actually respect the 75% cap.
       *  Default `min-width: auto` lets content (a long quote preview,
       *  an unbroken URL) push past the cap and shove the row past
       *  100%, which used to bleed across into the contact-sidebar
       *  area. See issue #165. */}
      <div className="group/actions relative min-w-0 max-w-[75%]">
        {children}
        <div
          data-touch-open={touchOpen ? "true" : undefined}
          className={cn(
            "absolute -top-3 z-10 flex h-7 items-center gap-0.5 rounded-full border border-border bg-popover/95 px-1 shadow-md backdrop-blur-sm transition-opacity",
            "opacity-0 group-hover/actions:opacity-100 group-focus-within/actions:opacity-100",
            "data-[touch-open=true]:opacity-100",
            isAgent ? "right-3" : "left-3",
          )}
        >
          {/* Emoji reactions — only when the message has a wamid Meta can target */}
          {message.wamid && onReact && EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleReact(emoji)}
              className="flex h-5 w-5 items-center justify-center rounded-full text-sm leading-none hover:bg-muted"
              aria-label={t("reactWith").replace("{emoji}", emoji)}
            >
              {emoji}
            </button>
          ))}
          {/* Visual separator between emoji buttons and action buttons */}
          {message.wamid && onReact && (
            <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
          )}
          {/* Reply */}
          {onReply && (
            <button
              type="button"
              onClick={handleReply}
              className="flex h-5 w-5 items-center justify-center rounded-full text-popover-foreground hover:bg-muted hover:text-foreground"
              aria-label={t("reply")}
            >
              <CornerUpLeft className="h-3.5 w-3.5" />
            </button>
          )}
          {/* Copy text */}
          <button
            type="button"
            onClick={handleCopy}
            className="flex h-5 w-5 items-center justify-center rounded-full text-popover-foreground hover:bg-muted hover:text-foreground"
            aria-label={t("copyText")}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
