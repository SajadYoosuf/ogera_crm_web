"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Several overlays can be open at once (a confirm on top of a drawer). The page scrolls again only when the last one closes.
let scrollLocks = 0;
let previousOverflow = "";

function lockScroll() {
  if (scrollLocks === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  scrollLocks += 1;
}

function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.body.style.overflow = previousOverflow;
}

/**
 * The keyboard and focus rules every dialog and drawer shares:
 *  - focus moves into the panel when it opens, and returns to the button that opened it when it closes
 *  - Tab and Shift+Tab stay inside the panel
 *  - Escape closes it, unless `busy` (a save is running)
 *  - the page behind does not scroll
 * Attach the returned ref to the panel element and give it tabIndex={-1}.
 */
export function useOverlayBehavior<T extends HTMLElement = HTMLDivElement>(onClose: () => void, options: { active: boolean; busy?: boolean; initialFocus?: RefObject<HTMLElement | null> }): RefObject<T | null> {
  const { active, busy = false, initialFocus } = options;
  const panelRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  useEffect(() => {
    onCloseRef.current = onClose;
    busyRef.current = busy;
  });

  useEffect(() => {
    if (!active) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    lockScroll();

    const target = initialFocus?.current ?? panel?.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
    target?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Only the top-most overlay should react, so ignore the key when focus is inside a different panel.
        if (panel && document.activeElement !== document.body && !panel.contains(document.activeElement)) return;
        if (!busyRef.current) {
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || current === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unlockScroll();
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [active, initialFocus]);

  return panelRef;
}
