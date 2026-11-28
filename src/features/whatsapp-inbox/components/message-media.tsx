// Copied from wacrm src/components/inbox/message-media.tsx (MIT, © 2026 Arnas Donauskas).
// See THIRD_PARTY_NOTICES.md. Only the placeholder: showing the files themselves is plan Phase 5.

import { ImageOff } from "lucide-react";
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
