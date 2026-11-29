"use client";

/**
 * The open conversation: wacrm's message thread wired to our API, with the reply box under it.
 * Mount it with key={conversation.id} so switching conversation resets its state.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/auth";
import { isHeadRole } from "@/lib/shared/roles";
import { fetchEmployees, selectEmployees, selectEmployeesStatus } from "@/store/lookupsSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { INBOX_UNREAD_EVENT, assignThread, markRead, setConversationStatus } from "./api";
import { toConversation } from "./components/adapt";
import { MessageThread } from "./components/message-thread";
import type { Conversation, ConversationStatus, Message } from "./components/types";
import { useThread } from "./hooks/useThread";
import ReplyBox from "./ReplyBox";

const WINDOW_MS = 24 * 60 * 60 * 1000;

export default function ConversationPane({
  conversation,
  onPatch,
  onReload,
  onBack,
  contactPanelOpen,
  onToggleContactPanel,
}: {
  conversation: Conversation;
  onPatch: (id: string, changes: Partial<Conversation>) => void;
  onReload: () => void;
  onBack: () => void;
  contactPanelOpen: boolean;
  onToggleContactPanel: () => void;
}) {
  const { token, user } = useAuth();
  const dispatch = useAppDispatch();
  const employees = useAppSelector(selectEmployees);
  const employeesStatus = useAppSelector(selectEmployeesStatus);
  const head = isHeadRole(user?.role);
  const thread = useThread(conversation.id);

  useEffect(() => {
    if (head && token && employeesStatus === "idle") void dispatch(fetchEmployees(token));
  }, [head, token, employeesStatus, dispatch]);

  // Mark it read once the messages are on screen, and again when new ones arrive while it is open.
  const marking = useRef(false);
  const shown = !thread.loading && thread.messages.length > 0;
  useEffect(() => {
    if (!token || !shown || conversation.unread_count === 0 || marking.current) return;
    marking.current = true;
    markRead(token, conversation.id)
      .then(() => {
        onPatch(conversation.id, { unread_count: 0 });
        window.dispatchEvent(new Event(INBOX_UNREAD_EVENT));
      })
      .catch(() => undefined) // the next poll tries again
      .finally(() => { marking.current = false; });
  }, [token, shown, conversation.id, conversation.unread_count, onPatch]);

  const assignees = useMemo(
    () => (head ? employees.filter((e) => e.is_active && !e.deleted_at && !isHeadRole(e.role)).map((e) => ({ id: String(e.id), name: e.name })) : null),
    [head, employees],
  );

  async function changeStatus(status: ConversationStatus) {
    if (!token) return;
    const previous = conversation.status;
    onPatch(conversation.id, { status });
    try {
      await setConversationStatus(token, conversation.id, status);
    } catch (caught) {
      onPatch(conversation.id, { status: previous });
      toast.error(caught instanceof ApiError ? caught.message : "Could not change the status.");
    }
  }

  async function assign(employeeId: string) {
    if (!token) return;
    try {
      const row = await assignThread(token, conversation.id, Number(employeeId));
      onPatch(conversation.id, toConversation(row));
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "Failed to update assignment");
    }
  }

  // `now` is read once per render from state (set in an effect), never Date.now() during render.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const windowOpen = !!conversation.last_inbound_at && Date.parse(conversation.last_inbound_at) + WINDOW_MS > now;

  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const handleReply = useCallback((msg: Message) => setReplyTo(msg), []);
  const handleClearReply = useCallback(() => setReplyTo(null), []);
  const handleReact = useCallback(
    (msg: Message, emoji: string) => {
      if (!msg.wamid) return;
      void thread.sendReaction(msg.wamid, emoji).catch((err: unknown) => {
        toast.error(err instanceof ApiError ? err.message : "Reaction failed.");
      });
    },
    [thread],
  );

  return (
    <MessageThread
      conversation={conversation}
      messages={thread.messages}
      loading={thread.loading}
      error={thread.error}
      onRetry={() => void thread.reload()}
      hasOlder={thread.hasOlder}
      loadingOlder={thread.loadingOlder}
      onLoadOlder={() => void thread.loadOlder()}
      onStatusChange={(status) => void changeStatus(status)}
      assignees={assignees}
      onAssign={(id) => void assign(id)}
      onBack={onBack}
      onRefresh={() => { void thread.reload(); onReload(); }}
      contactPanelOpen={contactPanelOpen}
      onToggleContactPanel={onToggleContactPanel}
      onReply={handleReply}
      onReact={handleReact}
      footer={
        <ReplyBox
          windowOpen={windowOpen}
          replyTo={replyTo}
          onClearReply={handleClearReply}
          onSend={async (body) => {
            await thread.send(body);
            onReload();
          }}
        />
      }
    />
  );
}
