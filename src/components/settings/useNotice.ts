"use client";

import { useCallback, useState } from "react";
import { toast } from "@/components/ui";

export type Notice = { text: string; tone: "ok" | "error" } | null;

/**
 * The Settings tabs show a banner at the top of the form after a save. On a long form, or on a phone with a sticky
 * Save bar at the bottom, that banner is often scrolled out of sight and the person is left wondering whether it
 * worked. This keeps the banner and also raises the same message as a toast, which is visible wherever they are.
 * Clearing the notice (`setNotice(null)`) shows nothing.
 */
export function useNotice(): readonly [Notice, (next: Notice) => void] {
  const [notice, setState] = useState<Notice>(null);
  const setNotice = useCallback((next: Notice) => {
    setState(next);
    if (next) (next.tone === "ok" ? toast.success : toast.error)(next.text);
  }, []);
  return [notice, setNotice] as const;
}
