"use client";

/**
 * App-wide toasts (sonner). Mounted once in Providers; anywhere in the app call
 * `toast.success("Saved.")`, `toast.error(message)` or `toast("…")` from "@/components/ui".
 * Colours come from the theme tokens, so toasts match the rest of the kit.
 */

import type { CSSProperties } from "react";
import { Toaster as SonnerToaster, toast } from "sonner";

const THEME = {
  "--normal-bg": "#ffffff",
  "--normal-border": "#c4d2e1",
  "--normal-text": "#112a46",
  "--success-bg": "#eaf6f0",
  "--success-border": "#cde9db",
  "--success-text": "#094f33",
  "--error-bg": "#fdecea",
  "--error-border": "#f6c6c1",
  "--error-text": "#912018",
  "--warning-bg": "#fdf3dc",
  "--warning-border": "#f3d9a0",
  "--warning-text": "#8a5200",
  "--info-bg": "#e8f0fc",
  "--info-border": "#c4d2e1",
  "--info-text": "#1d5bbf",
  "--border-radius": "12px",
} as CSSProperties;

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      richColors
      closeButton
      duration={4000}
      mobileOffset={{ bottom: 16, left: 12, right: 12 }}
      style={THEME}
      toastOptions={{ className: "font-sans text-sm shadow-lg" }}
      containerAriaLabel="Notifications"
    />
  );
}

export { toast };
