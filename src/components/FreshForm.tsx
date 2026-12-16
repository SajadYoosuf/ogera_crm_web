"use client";

/**
 * Cache Components keeps visited pages mounted but hidden, so a form would come back with the old values,
 * or still saying "Saving…". This starts it blank again:
 *  - on every new visit (a link or a push), and
 *  - on Back to a form that was saved.
 * Back to a half-filled form that was not saved still keeps what was typed.
 */

import { useRouter } from "next/navigation";
import { createContext, Fragment, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const SavedContext = createContext<() => void>(() => {});

/** Call once the save has succeeded, so this form is cleared when the person leaves it. */
export function useMarkFormSaved() {
  return useContext(SavedContext);
}

export default function FreshForm({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  const [round, setRound] = useState(0);
  const saved = useRef(false);
  const markSaved = useCallback(() => { saved.current = true; }, []);

  // Runs when the page is hidden (not only on unmount), which is when a saved form should be thrown away.
  useLayoutEffect(() => () => {
    if (!saved.current) return;
    saved.current = false;
    setRound((value) => value + 1);
  }, []);

  return (
    <SavedContext.Provider value={markSaved}>
      <Fragment key={`${bfcacheId}-${round}`}>{children}</Fragment>
    </SavedContext.Provider>
  );
}
