"use client";

/**
 * MessageMedia — the photo, video, voice note or document inside a chat bubble.
 * The file is fetched with the user's login (a plain <img src> cannot send it) and shown from a temporary
 * browser URL. While it loads you see a grey box; if it fails you get a "Try again" link, not a broken image.
 */

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UiIcon } from "@/components/ui";
import { fetchMessageMedia, type ChatMessage } from "./api";

export default function MessageMedia({ message }: { message: ChatMessage }) {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const conversationId = message.conversation_id;
  const messageId = message.id;

  useEffect(() => {
    if (!token || conversationId === null) return;
    let cancelled = false;
    let created: string | null = null;
    fetchMessageMedia(token, conversationId, messageId)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
        setFailed(false);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (created) URL.revokeObjectURL(created); };
  }, [token, conversationId, messageId, attempt]);

  const kind = message.content_type;
  const label = message.media_filename ?? (kind === "document" ? "Document" : kind);

  if (failed) {
    return (
      <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="mb-1 flex min-h-11 items-center gap-2 text-sm text-navy-600 underline">
        <UiIcon name="refresh" className="size-4" /> {label} could not load. Try again
      </button>
    );
  }
  if (!url) return <div aria-label={`Loading ${kind}`} className="mb-1 h-40 w-56 max-w-full animate-pulse rounded-lg bg-black/10 motion-reduce:animate-none" />;

  if (kind === "image" || kind === "sticker") {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mb-1 block">
        {/* eslint-disable-next-line @next/next/no-img-element -- a temporary blob URL, not a file Next can optimise */}
        <img src={url} alt={message.body && !message.body.startsWith("[") ? message.body : "Photo from the customer"} className="max-h-72 w-auto max-w-full rounded-lg object-cover" />
      </a>
    );
  }
  if (kind === "video") return <video src={url} controls className="mb-1 max-h-72 max-w-full rounded-lg" />;
  if (kind === "audio") return <audio src={url} controls className="mb-1 w-60 max-w-full" />;
  return (
    <a href={url} download={message.media_filename ?? "file"} className="mb-1 flex min-h-11 items-center gap-2.5 rounded-lg bg-black/[0.05] px-3 py-2 text-sm font-medium text-navy-800 hover:bg-black/[0.08]">
      <UiIcon name="download" className="size-5 shrink-0" />
      <span className="truncate">{label}</span>
    </a>
  );
}
