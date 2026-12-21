"use client";

/**
 * MessageMedia — the photo, video, voice note or document inside a chat bubble.
 * The file is fetched with the user's login (a plain <img src> cannot send it) and shown from a temporary
 * browser URL. While it loads you see a grey box; if it fails you get a "Try again" link, not a broken image.
 */

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { UiIcon } from "@/components/ui";
import { fetchMessageMedia, type ChatMessage } from "./api";

export default function MessageMedia({ message }: { message: ChatMessage }) {
  const { token } = useAuth();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [playFailed, setPlayFailed] = useState(false);
  const created = useRef<string | null>(null);
  const conversationId = message.conversation_id;
  const messageId = message.id;

  useEffect(() => {
    if (!token || conversationId === null) return;
    let cancelled = false;
    fetchMessageMedia(token, conversationId, messageId)
      .then((blob) => {
        if (cancelled) return;
        // Keep only "audio/ogg" from "audio/ogg; codecs=opus": some browsers refuse to play with the extra part.
        const clean = (message.media_mime ?? blob.type).split(";")[0].trim();
        const next = URL.createObjectURL(new Blob([blob], { type: clean || blob.type }));
        if (created.current) URL.revokeObjectURL(created.current);
        created.current = next;
        setUrl(next);
        setFailed(false);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  // media_mime never changes for a saved message, so it is left out on purpose.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, conversationId, messageId, attempt]);

  // Free the temporary URL only when the bubble goes away. Revoking earlier breaks audio and video that are still playing.
  useEffect(() => () => { if (created.current) URL.revokeObjectURL(created.current); }, []);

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
  if ((kind === "video" || kind === "audio") && !playFailed) {
    const common = { src: url, controls: true, preload: "metadata" as const, onError: () => setPlayFailed(true) };
    return kind === "video"
      ? <video {...common} playsInline className="mb-1 max-h-72 min-h-24 w-64 max-w-full rounded-lg bg-black" />
      : <audio {...common} className="mb-1 h-11 w-64 max-w-full" />;
  }
  return (
    <a href={url} download={message.media_filename ?? "file"} className="mb-1 flex min-h-11 items-center gap-2.5 rounded-lg bg-black/[0.05] px-3 py-2 text-sm font-medium text-navy-800 hover:bg-black/[0.08]">
      <UiIcon name="download" className="size-5 shrink-0" />
      <span className="truncate">{playFailed ? `${label}: could not play here. Download` : label}</span>
    </a>
  );
}
