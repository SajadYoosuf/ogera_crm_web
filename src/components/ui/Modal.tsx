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
  /**
   * "sheet" (default): a bottom sheet on phones, centred from sm up. Good for forms and long content.
   * "center": centred on every screen. Use it for short questions and confirmations (delete, cancel, discard),
   * where the whole message should sit in the middle of the person's attention, not at the bottom edge.
   */
  placement?: "sheet" | "center";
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
export function Modal({ open, onClose, title, description, footer, size = "md", placement = "sheet", busy = false, initialFocus, children }: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useOverlayBehavior<HTMLDivElement>(onClose, { active: open, busy, initialFocus });
  if (!open || typeof document === "undefined") return null;
  const centered = placement === "center";

  return createPortal(
    <div className={cn("fixed inset-0 z-50 flex justify-center", centered ? "items-center p-4 sm:p-6" : "items-end sm:items-center sm:p-6")}>
      <div aria-hidden="true" className="absolute inset-0 animate-fade-in bg-navy-900/45 backdrop-blur-[2px] motion-reduce:animate-none" onMouseDown={() => !busy && onClose()} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn("relative flex max-h-[92dvh] w-full flex-col overflow-hidden bg-white shadow-lg outline-none motion-safe:animate-dialog-in", centered ? "rounded-dialog" : "rounded-t-dialog sm:rounded-dialog", WIDTHS[size])}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-gradient" />
        {/* Grab handle: tells people on a phone this is a sheet they can dismiss. */}
        {!centered && <span aria-hidden="true" className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-navy-200 sm:hidden" />}
        <header className={cn("flex items-start gap-3 px-4 pb-2 sm:gap-4 sm:px-6 sm:pb-3 sm:pt-6", centered ? "pt-5" : "pt-2")}>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[17px] font-semibold leading-6 tracking-[-0.011em] text-navy-900">{title}</h2>
            {description && <p id={descId} className="mt-1 text-sm leading-5 text-navy-500">{description}</p>}
          </div>
          <IconButton label="Close" icon="close" size="sm" disabled={busy} onClick={onClose} className="-mr-2 -mt-1" />
        </header>
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2 sm:px-6 sm:pb-5", !footer && "max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]")}>{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-navy-100 bg-navy-50/70 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>*]:min-h-11 max-sm:[&>*]:flex-1 sm:px-6 sm:py-3.5">{footer}</footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
