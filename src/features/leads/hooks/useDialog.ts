"use client";

import { useEffect, useRef } from "react";

/**
 * useDialog — the keyboard behaviour every Leads modal shares.
 *
 *   - Escape closes the dialog (not while `busy`, e.g. a save is in flight).
 *   - Focus moves into the dialog when it opens, and goes back to the element
 *     that opened it when it closes, so keyboard users never lose their place.
 *
 * Attach the returned ref to the dialog's root element and give that element
 * tabIndex={-1} so it can take focus. Pass `active: false` while a dialog is
 * not showing, so the effects do nothing.
 */
export function useDialog<T extends HTMLElement = HTMLDivElement>(
  onClose: () => void,
  options: { active?: boolean; busy?: boolean } = {},
) {
  const { active = true, busy = false } = options;
  const ref = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Focus on open, restore on close.
  useEffect(() => {
    if (!active) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = ref.current;
    if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true });
    return () => {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [active]);

  // Escape closes.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy || event.defaultPrevented) return;
      // A dropdown or menu open inside the dialog takes the first Escape; the dialog stays open.
      if (document.querySelector("[data-radix-popper-content-wrapper]")) return;
      // Only the top-most dialog reacts: a dialog opened on top of this one (focus inside another panel) handles its own Escape.
      const node = ref.current;
      if (node && document.activeElement !== document.body && !node.contains(document.activeElement)) return;
      onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [active, busy]);

  return ref;
}
