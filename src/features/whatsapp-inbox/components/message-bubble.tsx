"use client";

// Copied from wacrm src/components/inbox/message-bubble.tsx (MIT, © 2026 Arnas Donauskas).
// See THIRD_PARTY_NOTICES.md. Layout and classes are wacrm's. Changed: files show wacrm's placeholder
// until plan Phase 5; template header, footer and buttons and the AI badge are left out (Phase 4 / not
// used); the read tick and failed icon use our tokens (theme-map.md).

import { cn } from "@/features/whatsapp/ui/utils";
import type { Message } from "./types";
import {
  Clock,
  Check,
  CheckCheck,
  XCircle,
  MapPin,
  LayoutTemplate,
  CornerDownLeft,
} from "lucide-react";
import { format } from "date-fns";
import { ReplyQuote } from "./reply-quote";
import { MessageReactions } from "./message-reactions";
import { LinkifyText } from "./linkify-text";
import { MediaDisplay } from "./message-media";
import { useTranslations, type Translator } from "./i18n";

/**
 * "[title] — [details]" for a failed message, or null when the row
 * has no reason from Meta. Shared by the status
 * icon's tooltip and the line under the bubble.
 */
function failureReason(message: Message): string | null {
  if (message.status !== "failed" || !message.error_title) return null;
  return message.error_details
    ? `${message.error_title} — ${message.error_details}`
    : message.error_title;
}

function StatusIcon({
  status,
  title,
}: {
  status: Message["status"];
  /** Tooltip for the failed state — Meta's reason, when we have one. */
  title?: string | null;
}) {
  switch (status) {
    case "sending":
      return <Clock aria-label="Sending" className="h-3 w-3 text-muted-foreground" />;
    case "sent":
      return <Check aria-label="Sent" className="h-3 w-3 text-primary-foreground/70" />;
    case "delivered":
      return <CheckCheck aria-label="Delivered" className="h-3 w-3 text-primary-foreground/70" />;
    case "read":
      // activity-call-icon blue, on a white chip so it reads on the green bubble
      return (
        <span className="inline-flex rounded-full bg-white px-0.5">
          <CheckCheck aria-label="Read" className="h-3 w-3 text-[#1565D8]" />
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex rounded-full bg-white px-0.5" title={title ?? undefined}>
          <XCircle aria-label="Failed" className="h-3 w-3 text-[#B42323]" />
        </span>
      );
    default:
      return null;
  }
}

function MessageContent({
  message,
  t,
  isAgent,
}: {
  message: Message;
  t: Translator;
  /** Outbound bubbles sit on the primary fill — badges must invert. */
  isAgent: boolean;
}) {
  const text = (value: string, className = "whitespace-pre-wrap break-words text-sm") => (
    <p className={className}>
      <LinkifyText text={value} isAgent={isAgent} />
    </p>
  );

  switch (message.content_type) {
    case "text":
      return text(message.content_text ?? "");

    case "image":
    case "video":
    case "audio":
      return (
        <div>
          <MediaDisplay
            url={message.media_url}
            contentType={message.content_type}
            filename={message.media_filename}
            label={t(message.content_type === "image" ? "photo" : message.content_type)}
            t={t}
          />
          {message.content_text && text(message.content_text, "mt-1 whitespace-pre-wrap break-words text-sm")}
        </div>
      );

    case "document":
      return (
        <MediaDisplay
          url={message.media_url}
          contentType="document"
          filename={message.media_filename}
          label={message.content_text || t("document")}
          t={t}
        />
      );

    case "template":
      // Templates are almost always outbound, where the bubble fill IS
      // `primary`, so the badge inverts there; with no stored body the
      // template's name is shown.
      return (
        <div>
          <span
            className={cn(
              "mb-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium",
              isAgent
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-primary/20 text-primary",
            )}
          >
            <LayoutTemplate className="h-3 w-3" />
            {t("template")}
          </span>
          {message.content_text
            ? text(message.content_text, "mt-1 whitespace-pre-wrap break-words text-sm")
            : message.template_name && (
                <p className="mt-1 break-words text-sm italic opacity-80">
                  {message.template_name}
                </p>
              )}
        </div>
      );

    case "location":
      return (
        <div className="flex items-center gap-2 text-sm">
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span>{message.content_text || t("locationShared")}</span>
        </div>
      );

    case "interactive":
      // A customer's button tap is marked so agents can tell it from typing.
      if (message.sender_type === "customer") {
        return (
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
              <CornerDownLeft className="h-3 w-3" />
              {t("buttonReply")}
            </span>
            {text(message.content_text || t("interactiveReply"))}
          </div>
        );
      }
      return text(message.content_text || t("interactiveReply"));

    default:
      return text(message.content_text || t("unsupported"));
  }
}

export function MessageBubble({
  message,
  reply,
}: {
  message: Message;
  /** Pre-computed quote info for messages that reply to another. */
  reply?: { authorLabel: string; preview: string } | null;
}) {
  const t = useTranslations("bubble");

  const isAgent = message.sender_type === "agent";
  const time = format(new Date(message.created_at), "HH:mm");
  const failure = isAgent ? failureReason(message) : null;

  // Row alignment + width cap are owned by <MessageActions> so its hover
  // group matches the bubble's content area, not the full row.
  return (
    <div
      className={cn(
        "flex flex-col",
        isAgent ? "items-end" : "items-start",
      )}
    >
      <div
        className={cn(
          "relative rounded-2xl px-3 py-2",
          isAgent
            ? "rounded-br-md bg-primary text-primary-foreground"
            : "rounded-bl-md bg-muted text-foreground",
        )}
      >
        {reply && (
          <ReplyQuote
            authorLabel={reply.authorLabel}
            preview={reply.preview}
            onPrimary={isAgent}
          />
        )}
        <MessageContent message={message} t={t} isAgent={isAgent} />
        <div
          className={cn(
            "mt-1 flex items-center gap-1",
            isAgent ? "justify-end" : "justify-start",
          )}
        >
          <span
            className={cn(
              "text-[10px]",
              // Outbound bubbles sit on the primary fill, so the
              // timestamp must read against that (not the neutral
              // foreground) — otherwise it goes low-contrast in light
              // mode. Inbound bubbles use the muted surface.
              isAgent ? "text-primary-foreground/70" : "text-muted-foreground",
            )}
          >
            {time}
          </span>
          {isAgent && <StatusIcon status={message.status} title={failure} />}
        </div>
      </div>
      {failure && (
        <p
          className="mt-0.5 px-1 text-[10px] leading-tight text-muted-foreground"
          title={failure}
        >
          {t("notDelivered")}: {failure}
        </p>
      )}
      {message.reactions.length > 0 && <MessageReactions reactions={message.reactions} />}
    </div>
  );
}
