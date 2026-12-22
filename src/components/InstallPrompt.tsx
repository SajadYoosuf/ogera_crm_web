"use client";

import { useEffect, useRef, useState } from "react";
import { Button, IconButton } from "@/components/ui";

/**
 * A small card, shown once in a while on a phone or tablet, that offers to put Ogera CRM on the home screen.
 * Installed, the app opens full screen: no browser address bar or bottom bar, its own icon, like any other app.
 *
 *  - Android and desktop Chrome say when the site can be installed (`beforeinstallprompt`); the card then has one
 *    Install button that opens the system's own install dialog.
 *  - iPhone and iPad never say so and have no install button for a website, so the card shows the two taps instead.
 *
 * Never shown when the app already runs installed, on a mouse-and-keyboard computer, or for 30 days after "Not now".
 */

const KEY = "ogera.install.hint.v1";
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const DELAY_MS = 4000;

type Mode = "none" | "android" | "ios";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isInstalled(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || ["standalone", "fullscreen", "minimal-ui"].some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches);
}

/** A touch device with a phone or tablet sized window. A narrow desktop window is not one. */
function isTouchDevice(): boolean {
  return window.matchMedia("(pointer: coarse)").matches && window.matchMedia("(max-width: 1023px)").matches;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS 13+ pretends to be a Mac; a Mac with a touch screen is an iPad.
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function hidden(): boolean {
  try {
    const stored = window.localStorage.getItem(KEY);
    if (!stored) return false;
    if (stored === "installed") return true;
    return Date.now() < (JSON.parse(stored) as { until?: number }).until!;
  } catch {
    return false;
  }
}

function remember(value: "installed" | "snooze"): void {
  try {
    window.localStorage.setItem(KEY, value === "installed" ? "installed" : JSON.stringify({ until: Date.now() + SNOOZE_MS }));
  } catch {
    // Private mode or full storage: the card may come back next visit, which is harmless.
  }
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="inline size-[18px] -translate-y-px fill-none stroke-current stroke-[1.75] [stroke-linecap:round] [stroke-linejoin:round]">
      <path d="M12 15V4M8.5 7.5 12 4l3.5 3.5" />
      <path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 18 10.5h-1" />
    </svg>
  );
}

export default function InstallPrompt() {
  const [mode, setMode] = useState<Mode>("none");
  const deferred = useRef<InstallEvent | null>(null);
  const ready = useRef(false);

  useEffect(() => {
    if (isInstalled() || !isTouchDevice() || hidden()) return;

    const onPrompt = (event: Event) => {
      event.preventDefault(); // keep Chrome's own mini bar away: this card is the offer
      deferred.current = event as InstallEvent;
      if (ready.current) setMode("android"); // the browser decided late
    };
    const onInstalled = () => {
      remember("installed");
      deferred.current = null;
      setMode("none");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Wait a few seconds so the card never covers the first screen the person came to see.
    const timer = window.setTimeout(() => {
      ready.current = true;
      if (deferred.current) setMode("android");
      else if (isIos()) setMode("ios");
    }, DELAY_MS);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "none") return null;

  const notNow = () => {
    remember("snooze");
    setMode("none");
  };

  const install = async () => {
    const event = deferred.current;
    if (!event) return;
    deferred.current = null; // an install event can be used once
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      remember(outcome === "accepted" ? "installed" : "snooze");
    } catch {
      remember("snooze");
    }
    setMode("none");
  };

  return (
    <aside
      aria-label="Install Ogera CRM"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[44] mx-auto max-w-md rounded-card border border-navy-200 bg-white p-4 shadow-lg motion-safe:animate-dialog-in"
    >
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- a 40px fixed icon from /public, nothing to optimise */}
        <img src="/icons/icon-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-xl border border-navy-100" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-5 text-navy-900">Add Ogera CRM to your home screen</p>
          <p className="mt-0.5 text-[13px] leading-5 text-navy-500">Opens full screen, with no browser bars, and starts from its own icon.</p>
        </div>
        <IconButton label="Not now" icon="close" size="sm" onClick={notNow} className="-mr-2 -mt-1" />
      </div>

      {mode === "android" ? (
        <div className="mt-3 flex gap-2">
          <Button variant="primary" className="flex-1" onClick={install}>Install</Button>
          <Button variant="ghost" onClick={notNow}>Not now</Button>
        </div>
      ) : (
        <>
          <ol className="mt-3 space-y-1.5 rounded-xl bg-navy-50 px-3.5 py-3 text-[13px] leading-5 text-navy-700">
            <li>1. Tap the Share button <span className="text-navy-900"><ShareGlyph /></span> in Safari.</li>
            <li>2. Choose <strong className="font-semibold text-navy-900">Add to Home Screen</strong>.</li>
            <li>3. Tap <strong className="font-semibold text-navy-900">Add</strong>.</li>
          </ol>
          <Button variant="secondary" className="mt-3 w-full" onClick={notNow}>Got it</Button>
        </>
      )}
    </aside>
  );
}
