// Copied from wacrm src/components/inbox/message-media.tsx (MIT, © 2026 Arnas Donauskas).
// See THIRD_PARTY_NOTICES.md. Phase 5: real media display (image, video, audio, document).

import { FileDown, ImageOff } from "lucide-react";
import type { Translator } from "./i18n";

export function MediaUnavailable({
  label,
  t,
}: {
  label: string;
  t: Translator;
}) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <ImageOff className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span>{t("unavailable", { label })}</span>
    </div>
  );
}

export function MediaDisplay({
  url,
  contentType,
  filename,
  label,
  t,
}: {
  url: string | null;
  contentType: string;
  filename: string | null;
  label: string;
  t: Translator;
}) {
  if (!url) {
    return <MediaUnavailable label={label} t={t} />;
  }

  if (contentType === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={label}
        loading="lazy"
        className="max-h-64 w-full rounded-lg object-cover"
      />
    );
  }

  if (contentType === "audio") {
    return (
      // eslint-disable-next-line jsx-a11y/media-has-caption
      <audio controls src={url} className="w-full" />
    );
  }

  if (contentType === "video") {
    return (
      // eslint-disable-next-line jsx-a11y/media-has-caption
      <video controls src={url} className="max-h-64 w-full rounded-lg" />
    );
  }

  // document / fallback
  const displayName = filename || label;
  return (
    <a
      href={url}
      download={displayName}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-xs hover:bg-muted/60"
    >
      <FileDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{displayName}</span>
    </a>
  );
}
