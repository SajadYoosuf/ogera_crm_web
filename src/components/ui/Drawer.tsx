"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useOverlayBehavior } from "@/hooks/useOverlayBehavior";
import { cn } from "./cn";
import { IconButton } from "./Button";

export type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  busy?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

const WIDTHS = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-xl" } as const;

/** A panel from the right edge for viewing or editing a record while the list stays behind it. Full width on phones. */
export function Drawer({ open, onClose, title, description, footer, size = "md", busy = false, initialFocus, children }: DrawerProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useOverlayBehavior<HTMLDivElement>(onClose, { active: open, busy, initialFocus });
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div aria-hidden="true" className="absolute inset-0 animate-fade-in bg-navy-900/40 motion-reduce:animate-none" onMouseDown={() => !busy && onClose()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn("relative flex h-full w-full flex-col bg-white shadow-lg outline-none motion-safe:animate-drawer-in sm:border-l sm:border-navy-200", WIDTHS[size])}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-gradient" />
        <header className="flex items-start gap-4 border-b border-navy-100 px-5 py-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-[17px] font-semibold leading-6 tracking-[-0.011em] text-navy-900">{title}</h2>
            {description && <p id={descId} className="mt-0.5 text-sm leading-5 text-navy-500">{description}</p>}
          </div>
          <IconButton label="Close" icon="close" size="sm" disabled={busy} onClick={onClose} className="-mr-2" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-navy-100 bg-navy-50/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
