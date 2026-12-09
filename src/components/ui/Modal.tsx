"use client";

import { useId, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useOverlayBehavior } from "@/hooks/useOverlayBehavior";
import { cn } from "./cn";
import { IconButton } from "./Button";

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons for the bottom bar. Put the one primary action last (on the right). */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** True while a save is running: Escape, the close button and clicks outside stop closing it. */
  busy?: boolean;
  /** Which element to focus on open. By default the first control marked `data-autofocus`, else the panel. */
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

const WIDTHS = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" } as const;

/**
 * A centred dialog on larger screens and a bottom sheet on phones. Header, scrolling body and a
 * sticky footer, so a long form never hides its buttons. Use for short, focused tasks; use Drawer
 * when the person needs to keep the list in view.
 */
export function Modal({ open, onClose, title, description, footer, size = "md", busy = false, initialFocus, children }: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useOverlayBehavior<HTMLDivElement>(onClose, { active: open, busy, initialFocus });
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden="true" className="absolute inset-0 animate-fade-in bg-navy-900/45 backdrop-blur-[2px] motion-reduce:animate-none" onMouseDown={() => !busy && onClose()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn("relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-dialog bg-white shadow-lg outline-none motion-safe:animate-dialog-in sm:rounded-dialog", WIDTHS[size])}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-gradient" />
        <header className="flex items-start gap-4 px-5 pb-3 pt-6 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[17px] font-semibold leading-6 tracking-[-0.011em] text-navy-900">{title}</h2>
            {description && <p id={descId} className="mt-1 text-sm leading-5 text-navy-500">{description}</p>}
          </div>
          <IconButton label="Close" icon="close" size="sm" disabled={busy} onClick={onClose} className="-mr-2 -mt-1" />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-2 sm:px-6">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-navy-100 bg-navy-50/70 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
