"use client";

import type { ReactNode } from "react";
import { ApiError } from "@/lib/api/auth";
import { buttonClass, CONTROL_BASE, controlState } from "@/components/ui";

// Settings buttons are the shared kit's buttons, so they look and size like every other page (44px on touch).
export const primaryButton = buttonClass("primary", "md");
export const secondaryButton = buttonClass("secondary", "md");
/** Save and confirm actions: the primary style. The disabled state reads as "nothing to save". */
export const accentButton = buttonClass("primary", "md");
/** A text input or select in a settings form: the kit's control look. */
export const fieldInput = `${CONTROL_BASE} ${controlState(false)} h-10 px-3`;
/** The label above a settings field. */
export const fieldLabel = "text-[13px] font-medium text-navy-700";
/** Small row actions (Hide, Rename, Turn off). */
export const rowButton = buttonClass("secondary", "sm");
export const rowDangerButton = buttonClass("destructive", "sm");
export const rowPrimaryButton = buttonClass("primary", "sm");
/** Move up and move down arrows: stacked with a mouse, side by side and 44px on touch screens. */
export const reorderGroup = "flex flex-col pointer-coarse:flex-row pointer-coarse:gap-1";
export const reorderButton = "tap-square grid h-5 w-7 place-items-center rounded text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 disabled:opacity-30 disabled:hover:bg-transparent";
export const iconButton = "tap-square inline-flex size-11 items-center justify-center rounded-control text-navy-400 transition-colors hover:bg-navy-100 hover:text-navy-700 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand-600/35 disabled:opacity-30 disabled:hover:bg-transparent sm:size-9";

export function Icon({ children, className = "w-4 h-4" }: { children: ReactNode; className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}

export const icons = {
  up: <path d="m6 14 6-6 6 6" />,
  down: <path d="m6 10 6 6 6-6" />,
  grip: <><circle cx="8" cy="6" r="1" /><circle cx="8" cy="12" r="1" /><circle cx="8" cy="18" r="1" /><circle cx="16" cy="6" r="1" /><circle cx="16" cy="12" r="1" /><circle cx="16" cy="18" r="1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
  lock: <><rect width="16" height="11" x="4" y="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 8v4.5M12 16h.01" /></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  pencil: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
};

/** What a person sees when a request fails: the API's own sentence, never a stack trace. */
export const errorText = (caught: unknown, fallback = "Something went wrong. Please try again.") => (caught instanceof ApiError ? caught.message : fallback);

export function Spinner() {
  return (
    <div className="space-y-2.5" role="status" aria-label="Loading">
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-card bg-navy-100/70 motion-reduce:animate-none" />)}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-card border border-danger-200 bg-danger-50 px-6 py-8 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-white text-danger-600 shadow-xs"><Icon className="size-5">{icons.alert}</Icon></span>
      <p className="max-w-sm text-sm font-medium text-danger-700">{message}</p>
      <button type="button" onClick={onRetry} className={secondaryButton}>Try again</button>
    </div>
  );
}

export function Toast({ message, tone = "ok" }: { message: string; tone?: "ok" | "error" }) {
  if (!message) return null;
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-sm ${tone === "error" ? "border-danger-200 bg-danger-50 text-danger-700" : "border-success-200 bg-success-50 text-success-600"}`}>
      <Icon className="mt-0.5 size-4 shrink-0">{tone === "error" ? icons.alert : icons.check}</Icon>
      <span className="font-medium">{message}</span>
    </p>
  );
}

/** A settings panel: white card, title row with an optional status on the right, then the content. */
export function Panel({ title, subtitle, status, children }: { title: string; subtitle?: string; status?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-navy-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] leading-5 text-navy-500">{subtitle}</p>}
        </div>
        {status}
      </div>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function Card({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 overflow-hidden rounded-card border border-navy-200/70 bg-white shadow-card">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-navy-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[13px] leading-5 text-navy-500">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
