"use client";

// Copied from wacrm src/components/inbox/message-thread.tsx (MIT, © 2026 Arnas Donauskas).
// See THIRD_PARTY_NOTICES.md. Layout, header and message list are wacrm's. Changed: messages come in as
// props from our API (hooks/useThread.ts); presence dots, AI banner, template picker and media viewer are
// left out; the composer is passed in as `footer` until plan Phase 4; only admins and managers get the
// assign menu, and it moves the lead (our backend has no "unassign"); amber and red use our tokens.

import { useState, useEffect, useLayoutEffect, useCallback, useRef, type ReactNode } from "react";
import { cn } from "@/features/whatsapp/ui/utils";
import type { Conversation, ConversationStatus, Message } from "./types";
import {
  MessageSquare,
  ChevronDown,
  UserPlus,
  Check,
  Clock,
  ArrowLeft,
  RefreshCw,
  PanelRightOpen,
  PanelRightClose,
} from "lucide-react";
import { format, isToday, isYesterday, differenceInHours } from "date-fns";
import { useTranslations, type Translator } from "./i18n";
import { Badge } from "@/features/whatsapp/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/features/whatsapp/ui/dropdown-menu";
import { MessageBubble } from "./message-bubble";
import { MessageActions } from "./message-actions";
import { Button } from "@/features/whatsapp/ui/button";

export type Assignee = { id: string; name: string };

interface MessageThreadProps {
  conversation: Conversation | null;
  messages: Message[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onStatusChange: (status: ConversationStatus) => void;
  /** Null for staff, who cannot reassign. */
  assignees: Assignee[] | null;
  onAssign: (employeeId: string) => void;
  /**
   * On mobile, the thread is shown full-screen with the conversation list
   * hidden. This callback lets the page deselect the active conversation
   * and reveal the list again. Rendered as a back-arrow in the header on
   * mobile only.
   */
  onBack?: () => void;
  onRefresh?: () => void;
  contactPanelOpen?: boolean;
  onToggleContactPanel?: () => void;
  /** The composer under the messages. */
  footer?: ReactNode;
  onReply?: (msg: Message) => void;
  onReact?: (msg: Message, emoji: string) => void;
}

function formatDateSeparator(dateStr: string, t: Translator): string {
  const date = new Date(dateStr);
  if (isToday(date)) return t("today");
  if (isYesterday(date)) return t("yesterday");
  return format(date, "MMMM d, yyyy");
}

function groupMessagesByDate(messages: Message[]) {
  const groups: { date: string; messages: Message[] }[] = [];
  let currentDate = "";

  for (const msg of messages) {
    const day = format(new Date(msg.created_at), "yyyy-MM-dd");
    if (day !== currentDate) {
      currentDate = day;
      groups.push({ date: msg.created_at, messages: [msg] });
    } else {
      groups[groups.length - 1].messages.push(msg);
    }
  }

  return groups;
}

const STATUS_OPTIONS: { label: string; value: ConversationStatus; color: string }[] = [
  { label: "Open", value: "open", color: "text-primary" },
  { label: "Pending", value: "pending", color: "text-[#9A5B00]" }, // status-progress-text
  { label: "Closed", value: "closed", color: "text-muted-foreground" },
];

/**
 * WhatsApp-style doodle background applied to the chat area (both the
 * active thread and the empty state). The SVG tile lives at
 * `/public/inbox-doodle.svg`.
 */
const DOODLE_BG_CLASSES =
  "bg-background bg-[url('/inbox-doodle.svg')] bg-repeat";

/** wacrm's 24-hour session timer, from the customer's last message. */
function sessionTimer(lastInboundAt: string | null, tTimer: Translator, now: Date) {
  if (!lastInboundAt) return { expired: true, remaining: tTimer("noCustomerMessages") };
  const hoursSince = differenceInHours(now, new Date(lastInboundAt));
  if (hoursSince >= 24) return { expired: true, remaining: tTimer("expired") };
  const hoursLeft = 24 - hoursSince;
  const remaining =
    hoursLeft >= 1
      ? tTimer("xhRemaining", { hours: Math.floor(hoursLeft) })
      : tTimer("xmRemaining", { minutes: Math.floor(hoursLeft * 60) });
  return { expired: false, remaining };
}

export function MessageThread({
  conversation,
  messages,
  loading,
  error,
  onRetry,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  onStatusChange,
  assignees,
  onAssign,
  onBack,
  onRefresh,
  contactPanelOpen,
  onToggleContactPanel,
  footer,
  onReply,
  onReact,
}: MessageThreadProps) {
  const t = useTranslations("messageThread");
  const tTimer = useTranslations("sessionTimer");

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAnchorRef = useRef<{ scrollHeight: number; scrollTop: number } | null>(null);
  // Purely visual spin state for the manual-refresh button.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);
  const handleRefreshClick = useCallback(() => {
    if (isRefreshing || !onRefresh) return;
    setIsRefreshing(true);
    onRefresh();
    refreshTimerRef.current = setTimeout(() => {
      setIsRefreshing(false);
      refreshTimerRef.current = null;
    }, 700);
  }, [isRefreshing, onRefresh]);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const handleLoadOlder = () => {
    const el = scrollRef.current;
    if (el) scrollAnchorRef.current = { scrollHeight: el.scrollHeight, scrollTop: el.scrollTop };
    onLoadOlder();
  };

  // Auto-scroll to bottom on new messages; keep the place when older ones are prepended.
  // A refresh that brings nothing new does not move the reader.
  const firstId = messages[0]?.id;
  const lastId = messages[messages.length - 1]?.id;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const anchor = scrollAnchorRef.current;
    scrollAnchorRef.current = null;
    if (anchor) {
      el.scrollTop = el.scrollHeight - anchor.scrollHeight + anchor.scrollTop;
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [firstId, lastId, loading]);

  // Empty state — same WhatsApp-style doodle background as the active
  // thread below, so swapping between empty/selected doesn't change the
  // pattern under the user's eye.
  if (!conversation) {
    return (
      <div className={cn("flex flex-1 flex-col items-center justify-center", DOODLE_BG_CLASSES)}>
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <MessageSquare className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-sm font-medium text-muted-foreground">
          {t("selectConversation")}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("selectConversationHint")}
        </p>
      </div>
    );
  }

  const contact = conversation.contact;
  const displayName = contact.name || contact.phone;
  const sessionInfo = sessionTimer(conversation.last_inbound_at, tTimer, now);
  const messageGroups = groupMessagesByDate(messages);
  const currentStatus = STATUS_OPTIONS.find(
    (s) => s.value === conversation.status
  );
  const assignedAgentId = conversation.assigned_agent_id;
  const assignLabel = assignedAgentId
    ? (conversation.owner_name ?? t("assigned"))
    : t("assign");

  return (
    // `min-w-0` is load-bearing: the page already puts min-w-0 on the
    // thread's flex *wrapper* (issue #165), but this root keeps the
    // default `min-width: auto`, so a single wide message (long unbroken
    // URL/word) expands the whole thread past its flex share and the chat
    // paints on top of the contact sidebar. Letting the root shrink lets
    // the bubbles' break-words / max-w caps apply. Issue #257.
    <div className={cn("flex min-w-0 flex-1 flex-col", DOODLE_BG_CLASSES)}>
      {/* Header — solid card surface sits on top of the doodle so the
          name/avatar/dropdowns stay legible. */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-card px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {/* Back-to-list button — mobile only. Hidden on lg+ where the
              conversation list is always visible next to the thread. */}
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label={t("backToConversations")}
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground lg:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-foreground">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-foreground">{displayName}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {contact.phone}
            </p>
          </div>
          {/* Session timer badge — hidden on the narrowest phones so
              the name + back arrow keep their room. */}
          <Badge
            variant="outline"
            className={cn(
              "ml-1 hidden gap-1 border-border text-[10px] sm:inline-flex sm:ml-2",
              sessionInfo.expired ? "text-[#B42323]" : "text-primary"
            )}
          >
            <Clock className="h-3 w-3" />
            {sessionInfo.remaining}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          {/* Contact-panel toggle — wide screens only (our panel shows from
              xl, because of the app's own sidebar). Issue #258. */}
          {onToggleContactPanel && (
            <button
              type="button"
              onClick={onToggleContactPanel}
              aria-label={
                contactPanelOpen ? t("hideContactPanel") : t("showContactPanel")
              }
              title={contactPanelOpen ? t("hideContact") : t("showContact")}
              aria-pressed={contactPanelOpen}
              className={cn(
                "hidden h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-muted hover:text-foreground xl:inline-flex",
                contactPanelOpen ? "text-primary" : "text-muted-foreground",
              )}
            >
              {contactPanelOpen ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
            </button>
          )}

          {/* Manual refresh */}
          {onRefresh && (
            <button
              type="button"
              onClick={handleRefreshClick}
              disabled={isRefreshing}
              aria-label={t("refreshConversation")}
              title={t("refresh")}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60",
              )}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")}
              />
            </button>
          )}

          {/* Status dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(
                  "inline-flex items-center justify-center h-7 gap-1 px-2 text-xs rounded-md hover:bg-muted",
                  currentStatus?.color ?? "text-muted-foreground"
                )}>
                {currentStatus ? t(`status${currentStatus.label}`) : t("status")}
                <ChevronDown className="h-3 w-3" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="border-border bg-popover"
            >
              {STATUS_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={() => onStatusChange(opt.value)}
                  className={cn("text-sm", opt.color)}
                >
                  {t(`status${opt.label}`)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Assign dropdown — a contact's owner is changed on the contact's page. */}
          {assignees && conversation.lead_id !== null && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={assignLabel}
                className={cn(
                  "inline-flex items-center justify-center h-7 gap-1 px-2 text-xs rounded-md hover:bg-muted",
                  assignedAgentId ? "text-primary" : "text-muted-foreground"
                )}
              >
                <UserPlus className="h-3 w-3" />
                <span className="hidden sm:inline">{assignLabel}</span>
                <ChevronDown className="h-3 w-3" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="border-border bg-popover"
              >
                {assignees.length === 0 ? (
                  <DropdownMenuItem disabled className="text-sm text-muted-foreground">
                    {t("noTeammates")}
                  </DropdownMenuItem>
                ) : (
                  assignees.map((p) => {
                    const isSelected = p.id === assignedAgentId;
                    return (
                      <DropdownMenuItem
                        key={p.id}
                        onClick={() => onAssign(p.id)}
                        className={cn(
                          "text-sm",
                          isSelected ? "text-primary" : "text-popover-foreground"
                        )}
                      >
                        <span className="flex-1">{p.name}</span>
                        {isSelected && <Check className="ml-2 h-3 w-3" />}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        {error && (
          <div role="alert" className="mx-auto mb-3 w-fit rounded-lg border border-border bg-card px-4 py-2 text-center text-xs text-destructive">
            {error}{" "}
            <button type="button" onClick={onRetry} className="font-semibold underline">Retry</button>
          </div>
        )}
        {loading ? (
          <div className="flex items-center justify-center py-12" role="status" aria-label="Loading messages">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : messages.length === 0 ? (
          !error && (
            <div className="flex flex-col items-center justify-center py-12">
              <p className="text-sm text-muted-foreground">{t("noMessagesYet")}</p>
              <p className="text-xs text-muted-foreground">
                {t("sendTemplateHint")}
              </p>
            </div>
          )
        ) : (
          <div className="space-y-4">
            {hasOlder && (
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleLoadOlder}
                  disabled={loadingOlder}
                >
                  {loadingOlder ? t("loadingOlder") : t("loadOlder")}
                </Button>
              </div>
            )}
            {messageGroups.map((group) => (
              <div key={group.date}>
                {/* Date separator */}
                <div className="mb-4 flex items-center justify-center">
                  <span className="rounded-full bg-muted px-3 py-1 text-[10px] font-medium text-muted-foreground">
                    {formatDateSeparator(group.date, t)}
                  </span>
                </div>
                {/* Messages */}
                <div className="space-y-2">
                  {group.messages.map((msg) => (
                    <MessageActions key={msg.id} message={msg} onReply={onReply} onReact={onReact}>
                      <MessageBubble
                        message={msg}
                        reply={
                          msg.reply
                            ? {
                                authorLabel: msg.reply.sender_type === "agent" ? t("you") : displayName,
                                preview: msg.reply.preview,
                              }
                            : null
                        }
                      />
                    </MessageActions>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Composer */}
      {footer}
    </div>
  );
}
