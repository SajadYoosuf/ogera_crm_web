"use client";

/**
 * RowActionMenu — the kebab (⋮) dropdown shared by the lead and contact lists, so both
 * show the same actions in the same order.
 *
 *   Edit, Activity Log, Follow-up, Convert, then Delete (asks first in a centred dialog, no window.confirm).
 *
 * Follow-up, Convert and Delete appear only when their handler is given.
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ConfirmDialog } from "@/components/ui";

type Props = {
  /** Accessible name of the ⋮ button. */
  label: string;
  /** Question shown before deleting, e.g. "Delete this lead?". */
  deleteQuestion: string;
  /** What will happen, e.g. "Asha Menon will be removed from your lists." */
  deleteDescription?: string;
  /** The confirm button, named after the action, e.g. "Delete lead". */
  deleteConfirmLabel?: string;
  onEdit: () => void;
  onActivityLog: () => void;
  onFollowup?: () => void;
  onConvert?: () => void;
  /** "Assign to…". Phones only: from md up the table row has its own owner picker. */
  onAssign?: () => void;
  /** Called after the delete is confirmed. */
  onDelete?: () => Promise<void>;
};

export default function RowActionMenu({ label, deleteQuestion, deleteDescription, deleteConfirmLabel = "Delete", onEdit, onActivityLog, onFollowup, onConvert, onAssign, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // The menu is portalled to <body> so the table's sticky Action column and its
  // overflow scroller can neither cover nor clip it. Position comes from the trigger.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const r = triggerRef.current.getBoundingClientRect();
    setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function close() {
      setOpen(false);
      setConfirming(false);
    }
    function handler(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function toggle(e: React.MouseEvent) {
    e.stopPropagation();
    setOpen((v) => !v);
    setConfirming(false);
  }

  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  async function handleDelete() {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <div className="relative inline-block">
      {/* Kebab trigger */}
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="tap-square flex h-7 w-7 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
      >
        <KebabIcon />
      </button>

      {open && pos && createPortal(
        // Portal clicks still bubble through React, so they are stopped before they reach a clickable row.
        <div ref={menuRef} onClick={(e) => e.stopPropagation()} style={{ top: pos.top, right: pos.right }} className="fixed z-50 min-w-[160px] rounded-xl border border-gray-100 bg-white text-left shadow-lg ring-1 ring-black/5">
          <ul className="py-1" role="menu">
            <MenuItem onClick={choose(onEdit)}>Edit</MenuItem>
            <MenuItem onClick={choose(onActivityLog)}>Activity Log</MenuItem>
            {onFollowup && <MenuItem onClick={choose(onFollowup)}>Follow-up</MenuItem>}
            {onConvert && <MenuItem onClick={choose(onConvert)}>Convert</MenuItem>}
            {onAssign && <MenuItem onClick={choose(onAssign)} className="md:hidden">Assign to…</MenuItem>}
            {onDelete && (
              <>
                <li role="separator" className="my-1 border-t border-gray-100" />
                <MenuItem onClick={() => { setOpen(false); setConfirming(true); }} danger>Delete</MenuItem>
              </>
            )}
          </ul>
        </div>,
        document.body,
      )}

      {/* The delete question is a centred dialog, not a small box on the button. The wrapper keeps clicks inside
          it (they bubble through the React tree) from opening the row underneath. */}
      {onDelete && (
        <div onClick={(e) => e.stopPropagation()}>
          <ConfirmDialog
            open={confirming}
            title={deleteQuestion}
            description={deleteDescription}
            confirmLabel={deleteConfirmLabel}
            busy={deleting}
            onConfirm={() => void handleDelete()}
            onClose={() => setConfirming(false)}
          />
        </div>
      )}
    </div>
  );
}

function MenuItem({
  children,
  onClick,
  danger = false,
  className = "",
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  className?: string;
}) {
  return (
    <li role="none" className={className}>
      <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className={`w-full px-4 py-2 text-left text-sm transition-colors ${
          danger
            ? "text-red-600 hover:bg-red-50"
            : "text-gray-700 hover:bg-gray-50"
        }`}
      >
        {children}
      </button>
    </li>
  );
}

function KebabIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <circle cx="10" cy="4" r="1.5" />
      <circle cx="10" cy="10" r="1.5" />
      <circle cx="10" cy="16" r="1.5" />
    </svg>
  );
}
